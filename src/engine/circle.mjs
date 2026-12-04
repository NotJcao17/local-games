import { normalize, seedSets } from "../data/words.mjs";
import { answer, canClose, check, clean, onlyHost, pick, pluralTop, shuffle, stage } from "./common.mjs";

export function circleStart(room, m, now) {
  const seeds = room.settings.seeds.split(/[\n,;]+/).map(x => clean(x, 22)).filter(Boolean);
  check(!seeds.length || seeds.length === 3 && new Set(seeds.map(normalize)).size === 3, "Escribe exactamente tres palabras iniciales distintas.");
  m.ring = (seeds.length ? seeds : pick(seedSets)).map((word, i) => ({ position: [0, 33, 66][i], word }));
  m.lives = room.settings.lives;
  m.count = 0;
  m.order = shuffle(m.people);
  m.used = m.ring.map(x => x.position);
  m.log = [];
  nextTurn(m, now);
}

function nextTurn(m, now) {
  m.round = m.log.length + 1;
  m.giver = m.order[(m.round - 1) % m.order.length];
  m.position = pick(Array.from({ length: 99 }, (_, i) => i + 1).filter(i => !m.used.includes(i)));
  m.used.push(m.position);
  m.clue = "";
  m.result = null;
  stage(m, "c-handoff", now);
}

function rightGap(m) {
  return m.ring.findLastIndex(item => item.position < m.position);
}

export function circlePending(m) {
  if (["c-handoff", "c-clue"].includes(m.stage)) return [m.giver];
  if (m.stage === "c-place") return m.people.filter(id => id !== m.giver && !Object.hasOwn(m.answers, id));
  return [];
}

function place(room, m, gap, now) {
  const correctGap = rightGap(m);
  const right = gap === correctGap;
  const leftWord = m.ring[correctGap].word;
  const rightWord = m.ring[(correctGap + 1) % m.ring.length].word;
  if (right) {
    m.count++;
    m.ring.splice(correctGap + 1, 0, { position: m.position, word: m.clue });
  } else m.lives--;
  m.result = { right, position: m.position, leftWord, rightWord, gap };
  m.log.push({ clue: m.clue, right });
  stage(m, "c-result", now);
}

export function circleAct(room, actor, action, now) {
  const m = room.match;
  switch (m.stage) {
    case "c-handoff":
      check(actor === m.giver && action.type === "ack", "Le toca a quien da la pista.", 403);
      stage(m, "c-clue", now, room.settings.seconds);
      break;
    case "c-clue": {
      if (action.type === "close") {
        onlyHost(room, actor);
        check(canClose(m, now), "Todavía queda tiempo para la pista.");
        place(room, m, null, now);
        break;
      }
      check(actor === m.giver && action.type === "clue", "Solo la persona de la pista puede enviarla.", 403);
      check(!canClose(m, now), "Se acabó el tiempo. Cierra el turno para seguir.");
      const clue = clean(action.value, 26);
      check(/^\p{L}+(?:[-’']\p{L}+)*$/u.test(clue), "Escribe una sola palabra, sin números.");
      check(!m.ring.some(item => normalize(item.word) === normalize(clue)), "Esa palabra ya está en el círculo.");
      m.clue = clue;
      stage(m, "c-place", now, room.settings.seconds);
      break;
    }
    case "c-place": {
      if (action.type === "close") {
        onlyHost(room, actor);
        check(canClose(m, now), "Todavía queda tiempo para elegir un hueco.");
        const best = pluralTop(m.answers);
        place(room, m, best.length === 1 ? Number(best[0]) : null, now);
        break;
      }
      check(action.type === "place" && Number.isInteger(action.gap) && action.gap >= 0 && action.gap < m.ring.length, "Elige un hueco del círculo.");
      check(!canClose(m, now), "Se acabó el tiempo. Cierra el turno para seguir.");
      if (room.mode === "local") {
        onlyHost(room, actor);
        place(room, m, action.gap, now);
      } else if (answer(m, actor, String(action.gap), circlePending(m))) {
        const best = pluralTop(m.answers);
        if (best.length === 1) place(room, m, Number(best[0]), now);
        else {
          m.tie = best.map(Number);
          stage(m, "c-tie", now);
        }
      }
      break;
    }
    case "c-tie":
      onlyHost(room, actor);
      check(action.type === "place" && m.tie.includes(action.gap), "Elijan entre los huecos empatados.");
      place(room, m, action.gap, now);
      break;
    case "c-result":
      onlyHost(room, actor);
      check(action.type === "advance", "El turno terminó.");
      if (!m.lives || m.count === room.settings.goal) stage(m, "c-end", now);
      else nextTurn(m, now);
      break;
    default: check(false, "La partida ya terminó.", 409);
  }
}

export function circleView(m, viewer) {
  const gap = rightGap(m);
  return {
    ring: m.ring, lives: m.lives, count: m.count, giver: m.giver,
    clue: m.clue, result: m.result, tie: m.stage === "c-tie" ? m.tie : null,
    secret: m.stage === "c-clue" && m.giver === viewer ? {
      number: m.position, left: m.ring[gap].word, right: m.ring[(gap + 1) % m.ring.length].word,
    } : null,
  };
}
