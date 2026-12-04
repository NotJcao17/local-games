import { roles, wolfKinds } from "../data/roles.mjs";
import { answer, canClose, check, nameOf, onlyHost, PASS, pluralTop, shuffle, stage } from "./common.mjs";

const actedAtNight = ["wolf", "seer", "aura", "guard", "sorcerer"];
const realWolf = key => wolfKinds.includes(key);
const liveRole = (m, key) => m.alive.filter(id => m.roles[id] === key);
const activeWolves = m => m.alive.filter(id => realWolf(m.roles[id]));

export function wolfDeck(settings, count) {
  const wolfCount = settings.wolves || Math.max(1, Math.floor(count / 4));
  const special = settings.roles;
  const wolves = wolfCount + special.filter(realWolf).length;
  check(wolves * 2 < count, "La manada debe empezar con menos de la mitad de los jugadores.");
  check(wolfCount + special.length <= count, "Hay más roles que jugadores. Quita algunos roles.");
  check(settings.moderator || special.every(id => roles[id].auto), "Esos roles necesitan narrador.");
  const requires = [["apprentice", "seer", "El Aprendiz necesita una Vidente."], ["vampireHunter", "vampire", "Cazavampiros necesita al menos un Vampiro."]];
  for (const [role, another, message] of requires) check(!special.includes(role) || special.includes(another), message);
  return [...Array(wolfCount).fill("wolf"), ...special, ...Array(count - wolfCount - special.length).fill("villager")];
}

export function wolfStart(room, m, now) {
  const assignments = shuffle(wolfDeck(room.settings, m.people.length));
  m.roles = Object.fromEntries(m.people.map((id, i) => [id, assignments[i]]));
  m.alive = [...m.people];
  m.night = 1;
  m.report = [];
  m.history = [];
  m.findings = {};
  m.lastGuards = {};
  m.hunterQueue = [];
  m.delayed = [];
  m.usedPrinces = [];
  m.noAttack = false;
  m.runoff = false;
  m.winner = null;
  m.moderatorNotes = "";
  stage(m, "w-reveal", now, room.mode === "room" ? 70 : 0);
}

export function wolfPending(m) {
  const sources = { "w-reveal": m.people, "w-night": m.alive, "w-vote": m.alive, "w-hunt": m.hunterQueue.slice(0, 1) };
  return (sources[m.stage] ?? []).filter(id => !Object.hasOwn(m.answers, id));
}

function awake(room, m, now) {
  m.suspects = [...m.alive];
  m.runoff = false;
  stage(m, room.settings.moderator ? "w-m-day" : "w-day", now, room.settings.seconds);
}

function night(room, m, now) {
  m.report = [];
  m.inspections = {};
  stage(m, room.settings.moderator ? "w-m-night" : "w-night", now, room.mode === "room" && !room.settings.moderator ? 65 : 0);
}

const ruled = {
  village: "La aldea gana",
  pack: "La manada gana",
  tanner: "La Curtidora gana",
  solo: "Gana el objetivo especial",
  draw: "La aldea queda vacía",
};

function win(m, winner, now) {
  m.winner = winner;
  stage(m, "w-end", now);
}

function eliminate(m, id, source) {
  if (!m.alive.includes(id)) return;
  const role = m.roles[id];
  m.alive = m.alive.filter(p => p !== id);
  m.report.push({ id, role, source });
  if (role === "hunter") m.hunterQueue.push(id);
  if (role === "tanner" && source === "vote") m.tannerWin = true;
}

function proceed(room, m, onDay, now) {
  if (m.hunterQueue.length && m.alive.length) {
    m.afterHuntDay = onDay;
    stage(m, "w-hunt", now, room.mode === "room" ? 40 : 0);
    return;
  }
  if (m.tannerWin) return win(m, "tanner", now);
  if (!m.alive.length) return win(m, "draw", now);
  if (liveRole(m, "seer").length === 0) {
    for (const id of liveRole(m, "apprentice")) {
      m.roles[id] = "seer";
      m.findings[id] = "Heredaste la visión de la Vidente.";
    }
  }
  const wolves = activeWolves(m).length;
  if (!wolves) return win(m, "village", now);
  if (wolves * 2 >= m.alive.length) return win(m, "pack", now);
  if (onDay) awake(room, m, now);
  else stage(m, "w-dusk", now);
}

function nightTargets(room, m, id) {
  const role = m.roles[id];
  if (!actedAtNight.includes(role)) return [];
  if (role === "wolf") {
    if (m.noAttack || room.settings.firstSafe && m.night === 1) return [];
    return m.alive.filter(p => !realWolf(m.roles[p]));
  }
  return m.alive.filter(p => p !== id && !(role === "guard" && m.lastGuards[id] === p));
}

function findingFor(room, m, viewer, target) {
  const name = nameOf(room, target) + " ";
  const role = m.roles[target];
  if (m.roles[viewer] === "seer") return name + (realWolf(role) || role === "lycan" ? "parece lobo." : "no parece lobo.");
  if (m.roles[viewer] === "aura") return name + (["villager", "wolf"].includes(role) ? "tiene un aura común." : "tiene un rol especial.");
  if (m.roles[viewer] === "sorcerer") return name + (role === "seer" ? "es la Vidente." : "no es la Vidente.");
  return null;
}

function resolveNight(room, m, now) {
  const wolves = activeWolves(m);
  const wolfVotes = Object.fromEntries(wolves.filter(id => m.answers[id]).map(id => [id, m.answers[id]]));
  const choice = pluralTop(wolfVotes);
  const delayed = m.delayed;
  m.delayed = [];
  let victim = choice.length === 1 ? choice[0] : null;
  const protection = new Set();
  for (const id of liveRole(m, "guard")) {
    const target = m.answers[id];
    m.lastGuards[id] = target;
    if (target && target !== PASS) protection.add(target);
  }
  if (protection.has(victim)) victim = null;
  m.noAttack = false;
  for (const id of m.alive) {
    const target = m.answers[id];
    if (!target || target === PASS) continue;
    const finding = findingFor(room, m, id, target);
    if (finding) m.findings[id] = finding;
  }
  for (const id of delayed) if (!protection.has(id)) eliminate(m, id, "night");
  if (victim && m.alive.includes(victim)) {
    const role = m.roles[victim];
    if (role === "cursed") {
      m.roles[victim] = "wolf";
      m.findings[victim] = "La manada te convirtió en lobo.";
    } else if (role === "tough" && !delayed.includes(victim)) m.delayed.push(victim);
    else {
      if (role === "diseased") m.noAttack = true;
      eliminate(m, victim, "night");
    }
  }
  proceed(room, m, true, now);
}

function resolveVote(room, m, now) {
  const mayors = Object.fromEntries(liveRole(m, "mayor").map(id => [id, 2]));
  const top = pluralTop(m.answers, mayors);
  if (top.length > 1 && !m.runoff) {
    m.suspects = top;
    m.runoff = true;
    stage(m, "w-vote", now, room.mode === "room" ? 45 : 0);
    return;
  }
  if (top.length === 1) {
    const id = top[0];
    if (m.roles[id] === "prince" && !m.usedPrinces.includes(id)) {
      m.usedPrinces.push(id);
      m.report = [{ id, role: "prince", source: "saved" }];
    } else {
      m.report = [];
      eliminate(m, id, "vote");
    }
  } else m.report = [];
  proceed(room, m, false, now);
}

export function wolfAct(room, actor, action, now) {
  const m = room.match;
  const pending = wolfPending(m);
  const close = () => { onlyHost(room, actor); check(canClose(m, now), "La fase todavía está abierta."); };
  switch (m.stage) {
    case "w-reveal":
      if (action.type === "close") { close(); stage(m, "w-dusk", now); break; }
      check(action.type === "ack", "Primero revisa tu rol.");
      if (answer(m, actor, true, pending)) stage(m, "w-dusk", now);
      break;
    case "w-dusk":
      onlyHost(room, actor);
      check(action.type === "advance", "Inicia la noche para seguir.");
      if (m.hasNight) m.night++;
      m.hasNight = true;
      night(room, m, now);
      break;
    case "w-night":
      if (action.type === "close") { close(); resolveNight(room, m, now); break; }
      if (action.type === "inspect") {
        check(!canClose(m, now) && pending.includes(actor) && !m.inspections[actor] && nightTargets(room, m, actor).includes(action.target) && findingFor(room, m, actor, action.target), "Solo puedes hacer una investigación por noche.");
        m.inspections[actor] = action.target;
        break;
      }
      check(!canClose(m, now), "La noche terminó.");
      check(action.type === "night" && (action.target === PASS || nightTargets(room, m, actor).includes(action.target)), "Elige una acción de tu rol.");
      if (answer(m, actor, m.inspections[actor] || action.target, pending)) resolveNight(room, m, now);
      break;
    case "w-day":
      onlyHost(room, actor);
      check(action.type === "advance", "Abre la votación para seguir.");
      stage(m, "w-vote", now, room.mode === "room" ? 45 : 0);
      break;
    case "w-vote":
      if (action.type === "close") { close(); resolveVote(room, m, now); break; }
      check(!canClose(m, now), "La votación ya cerró.");
      check(action.type === "vote" && (action.target === PASS || m.suspects.includes(action.target) && action.target !== actor), "Elige a otra persona o abstente.");
      if (answer(m, actor, action.target, pending)) resolveVote(room, m, now);
      break;
    case "w-hunt": {
      if (action.type === "close") close();
      else {
        check(!canClose(m, now), "El turno ya cerró.");
        check(action.type === "hunt" && pending.includes(actor) && (action.target === PASS || m.alive.includes(action.target)), "La Cazadora debe elegir a alguien o pasar.");
        if (action.target !== PASS) eliminate(m, action.target, "hunt");
      }
      m.hunterQueue.shift();
      proceed(room, m, m.afterHuntDay, now);
      break;
    }
    case "w-m-night":
    case "w-m-day": {
      onlyHost(room, actor);
      if (action.type === "notes") {
        m.moderatorNotes = typeof action.value === "string" ? action.value.slice(0, 3000) : "";
        break;
      }
      if (action.type === "assign") {
        check(Object.hasOwn(m.roles, action.player) && Object.hasOwn(roles, action.role), "Elige un jugador y un rol del catálogo.");
        m.roles[action.player] = action.role;
        break;
      }
      if (action.type === "win") {
        check(Object.hasOwn(ruled, action.winner), "Elige el bando ganador.");
        win(m, action.winner, now);
        break;
      }
      check(action.type === "moderate", "Registra el resultado para seguir.");
      const targets = Array.isArray(action.targets) ? [...new Set(action.targets)] : [];
      check(targets.every(id => m.alive.includes(id)), "Elige únicamente a jugadores activos.");
      m.report = [];
      for (const id of targets) eliminate(m, id, m.stage === "w-m-night" ? "night" : "vote");
      m.hunterQueue = [];
      if (m.stage === "w-m-night") awake(room, m, now);
      else stage(m, "w-dusk", now);
      break;
    }
    default: check(false, "La partida ya terminó.", 409);
  }
}

export function wolfView(room, viewer) {
  const m = room.match;
  const roleId = m.roles[viewer];
  const role = roles[m.stage === "w-reveal" && roleId === "drunk" ? "villager" : roleId];
  const waiting = !Object.hasOwn(m.answers, viewer);
  const cardVisible = role && waiting && ["w-reveal", "w-night"].includes(m.stage);
  const seesWolves = realWolf(roleId) || roleId === "minion";
  const revealAll = m.stage === "w-end" || (room.settings.moderator && room.host === viewer && ["w-m-night", "w-m-day"].includes(m.stage));
  const nightTarget = m.stage === "w-night" && waiting ? m.inspections?.[viewer] : null;
  return {
    alive: m.alive, night: m.night, suspects: m.suspects ?? m.alive, runoff: m.runoff,
    report: ["w-day", "w-dusk", "w-m-day", "w-hunt", "w-end"].includes(m.stage) ? m.report.map(entry => ({ ...entry, role: room.settings.revealDead || entry.source === "saved" || revealAll ? entry.role : null })) : [],
    card: cardVisible ? {
      role,
      allies: seesWolves ? m.alive.filter(p => p !== viewer && realWolf(m.roles[p])) : roleId === "mason" ? liveRole(m, "mason").filter(p => p !== viewer) : [],
      finding: m.findings[viewer],
    } : null,
    targets: m.stage === "w-night" && waiting ? nightTargets(room, m, viewer) : [],
    nightTarget,
    nightFinding: nightTarget ? findingFor(room, m, viewer, nightTarget) : null,
    ownRole: room.mode === "room" && m.stage !== "w-reveal" && role ? roles[roleId === "drunk" ? "villager" : roleId] : null,
    hunter: m.stage === "w-hunt" ? m.hunterQueue[0] : null,
    roster: revealAll ? m.roles : null,
    notes: revealAll && room.settings.moderator && room.host === viewer ? m.moderatorNotes : null,
    winner: m.winner ? ruled[m.winner] : null,
  };
}
