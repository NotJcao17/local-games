import { customWords, normalize, words } from "../data/words.mjs";
import { answer, canClose, check, nameOf, onlyHost, PASS, pick, pluralTop, shuffle, stage } from "./common.mjs";

export function impostorDeck(settings) {
  const { categories, custom } = settings;
  const regular = categories.includes("all") ? words : words.filter(w => categories.includes(w.group));
  const distinct = new Map([...regular, ...customWords(custom)].map(w => [normalize(w.word), w]));
  return [...distinct.values()];
}

export function impostorStart(room, match, now) {
  const included = room.players.flatMap(player => player.contribution || []).join("\n");
  const deck = impostorDeck({ ...room.settings, custom: [room.settings.custom, included].filter(Boolean).join("\n") });
  check(deck.length >= 2, "Elige una categoría o agrega al menos dos palabras propias.");
  const fresh = deck.filter(w => !room.usedWords.includes(normalize(w.word)));
  if (!fresh.length) room.usedWords = [];
  match.word = pick(fresh.length ? fresh : deck);
  room.usedWords.push(normalize(match.word.word));
  match.impostors = shuffle(match.people).slice(0, room.settings.impostors);
  match.order = shuffle(match.people);
  match.suspects = [...match.people];
  match.found = [];
  match.result = null;
  match.ballots = [];
  match.lap = 1;
  match.runoff = false;
  stage(match, "i-reveal", now, room.mode === "room" ? 70 : 0);
}

export function impostorPending(match, room) {
  if (room.mode === "local" && match.stage !== "i-reveal") return [];
  const active = match.people.filter(id => !match.found.includes(id));
  const sources = { "i-reveal": match.people, "i-vote": active, "i-guess": match.impostors };
  return (sources[match.stage] ?? []).filter(id => !Object.hasOwn(match.answers, id));
}

function beginVote(match, room, now) {
  stage(match, "i-vote", now, room.mode === "room" ? 45 : 0);
}

function outcome(room, match, winner, reason, now) {
  const winners = winner === "group" ? match.people.filter(id => !match.impostors.includes(id)) : match.impostors;
  for (const id of winners) match.scores[id] += 1;
  match.result = { winner, reason };
  stage(match, "i-result", now);
}

function countVote(room, match, now) {
  const leaders = pluralTop(match.answers);
  match.ballots.push({ votes: { ...match.answers }, leaders });
  resolveVote(room, match, leaders, now);
}

function resolveVote(room, match, leaders, now) {
  if (leaders.length !== 1) {
    if (!match.runoff && leaders.length > 1) {
      match.suspects = leaders;
      match.runoff = true;
      beginVote(match, room, now);
      return;
    }
    outcome(room, match, "impostors", leaders.length ? "El empate persistió." : "El grupo no señaló a nadie.", now);
    return;
  }
  const selected = leaders[0];
  if (!match.impostors.includes(selected)) {
    outcome(room, match, "impostors", nameOf(room, selected) + " sí conocía la palabra.", now);
    return;
  }
  match.found.push(selected);
  if (match.found.length === match.impostors.length) {
    if (room.settings.lastGuess) stage(match, "i-guess", now, room.mode === "room" ? 35 : 0);
    else outcome(room, match, "group", "El grupo encontró a todos los impostores.", now);
    return;
  }
  match.suspects = match.people.filter(id => !match.found.includes(id));
  match.runoff = false;
  stage(match, "i-discuss", now, room.settings.seconds);
}

export function impostorAct(room, actor, action, now) {
  const m = room.match;
  const pending = impostorPending(m, room);
  switch (m.stage) {
    case "i-reveal":
      if (action.type === "close") {
        onlyHost(room, actor);
        check(canClose(m, now), "Todavía queda tiempo para revisar tarjetas.");
        stage(m, "i-discuss", now, room.settings.seconds);
        break;
      }
      check(action.type === "ack", "Primero revisa tu tarjeta.");
      if (answer(m, actor, true, pending)) stage(m, "i-discuss", now, room.settings.seconds);
      break;
    case "i-discuss":
      onlyHost(room, actor);
      check(["advance", "vote-now"].includes(action.type), "Termina las pistas para votar.");
      if (action.type === "advance" && m.lap < room.settings.laps && !m.found.length) {
        m.lap++;
        stage(m, "i-discuss", now, room.settings.seconds);
      } else beginVote(m, room, now);
      break;
    case "i-vote":
      if (room.mode === "local") {
        onlyHost(room, actor);
        const leaders = action.leaders;
        check(action.type === "record-vote" && Array.isArray(leaders) && leaders.length <= m.suspects.length &&
          new Set(leaders).size === leaders.length && leaders.every(id => m.suspects.includes(id)), "Registra a quienes recibieron más señalamientos.");
        m.ballots.push({ leaders: [...leaders] });
        resolveVote(room, m, leaders, now);
        break;
      }
      if (action.type === "close") {
        onlyHost(room, actor);
        check(canClose(m, now), "Todavía queda tiempo para votar.");
        countVote(room, m, now);
        break;
      }
      check(!canClose(m, now), "La votación ya cerró.");
      check(action.type === "vote" && (action.target === PASS || action.target !== actor && m.suspects.includes(action.target)), "Elige a otra persona o abstente.");
      if (answer(m, actor, action.target, pending)) countVote(room, m, now);
      break;
    case "i-guess": {
      if (room.mode === "local") {
        onlyHost(room, actor);
        check(action.type === "record-guess" && (action.winner === null || m.impostors.includes(action.winner)), "Registra quién acertó la palabra.");
        if (action.winner === null) outcome(room, m, "group", "El grupo conservó la palabra secreta.", now);
        else outcome(room, m, "impostors", nameOf(room, action.winner) + " adivinó la palabra.", now);
        break;
      }
      if (action.type === "close") {
        onlyHost(room, actor);
        check(canClose(m, now), "El último intento sigue abierto.");
        outcome(room, m, "group", "El grupo conservó la palabra secreta.", now);
        break;
      }
      check(!canClose(m, now), "El último intento ya cerró.");
      check(action.type === "guess", "Escribe tu intento.");
      const correct = normalize(action.value).slice(0, 70) === normalize(m.word.word);
      const complete = answer(m, actor, correct, pending);
      if (correct) outcome(room, m, "impostors", nameOf(room, actor) + " adivinó la palabra.", now);
      else if (complete) outcome(room, m, "group", "El grupo conservó la palabra secreta.", now);
      break;
    }
    case "i-result":
      onlyHost(room, actor);
      check(action.type === "advance", "La ronda terminó.");
      if (m.round >= room.settings.rounds) stage(m, "i-end", now);
      else { m.round++; impostorStart(room, m, now); }
      break;
    default: check(false, "La partida ya terminó.", 409);
  }
}

export function impostorView(room, viewer) {
  const m = room.match;
  const isImpostor = m.impostors.includes(viewer);
  const finished = ["i-result", "i-end"].includes(m.stage);
  const card = m.people.includes(viewer) ? {
    isImpostor,
    word: isImpostor ? null : m.word.word,
    hint: isImpostor ? ({ none: null, category: m.word.category, soft: m.word.hint || (m.word.group === "custom" ? null : m.word.category) }[room.settings.hint]) : m.word.category,
  } : null;
  return {
    scores: m.scores, order: m.order, suspects: m.suspects, found: m.found,
    runoff: m.runoff, lap: m.lap, result: m.result && finished ? m.result : null,
    answer: finished ? m.word.word : null, impostors: finished ? m.impostors : null,
    verificationWord: room.mode === "local" && m.stage === "i-guess" ? m.word.word : null,
    ballots: finished ? m.ballots : null,
    card: m.stage === "i-reveal" && !Object.hasOwn(m.answers, viewer) ? card : null,
    ownCard: room.mode === "room" && ["i-discuss", "i-vote"].includes(m.stage) ? card : null,
  };
}
