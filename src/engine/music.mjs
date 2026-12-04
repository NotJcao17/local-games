import { tracks } from "../data/tracks.mjs";
import { normalize } from "../data/words.mjs";
import { answer, canClose, check, clean, onlyHost, randomId, shuffle, stage } from "./common.mjs";

export const trackCatalog = new Map(Object.values(tracks).flat().map(row => [row[0], row]));
const trimFeaturing = value => value.replace(/\s*[([]?(?:feat\.?|ft\.?|featuring)\s+.*$/i, "").trim();
const keys = value => [...new Set([normalize(value), normalize(trimFeaturing(value)), normalize(value.split(" (")[0])])];

function similarity(a, b) {
  const source = [...a];
  const target = [...b];
  let previous = Array.from({ length: target.length + 1 }, (_, i) => i);
  for (const [i, char] of source.entries()) {
    const next = [i + 1];
    for (const [j, other] of target.entries()) next.push(Math.min(next[j] + 1, previous[j + 1] + 1, previous[j] + Number(char !== other)));
    previous = next;
  }
  return previous[target.length];
}

export function musicMatch(guess, answerText) {
  const a = normalize(guess);
  if (!a) return false;
  return keys(answerText).some(b => a === b || (b.length >= 7 && similarity(a, b) <= (b.length >= 15 ? 2 : 1)));
}

function choices(pool, track, field) {
  const actual = field === 1 ? trimFeaturing(track[field]) : track[field];
  const candidates = [actual];
  const existing = new Set(keys(actual));
  for (const row of shuffle(pool)) {
    const candidate = field === 1 ? trimFeaturing(row[field]) : row[field];
    const normalized = normalize(candidate);
    if (!normalized || existing.has(normalized)) continue;
    existing.add(normalized);
    candidates.push(candidate);
    if (candidates.length === 4) break;
  }
  return shuffle(candidates);
}

export function musicStart(room, m, now) {
  const setting = room.settings.playlist;
  const pool = tracks[setting] ?? [...trackCatalog.values()];
  const used = new Set(room.usedTracks);
  let candidates = pool.filter(row => !used.has(row[0]));
  if (!candidates.length) {
    room.usedTracks = [];
    candidates = pool;
  }
  m.deck = shuffle(candidates).map(row => row[0]);
  m.unavailable = [];
  openTrack(room, m, pool, now);
}

function openTrack(room, m, pool, now) {
  const track = trackCatalog.get(m.deck.shift());
  check(track, "No quedan fragmentos disponibles en esta selección.");
  m.track = track[0];
  m.audioKey = randomId();
  room.usedTracks.push(track[0]);
  m.choices = room.mode === "room" && room.settings.musicMode === "choice" ? { titles: choices(pool, track, 1), artists: choices(pool, track, 2) } : null;
  m.result = null;
  stage(m, room.mode === "local" ? "m-answer" : "m-ready", now);
}

export function musicPending(m, room) {
  return room.mode === "room" && m.stage === "m-answer" ? m.people.filter(id => !Object.hasOwn(m.answers, id)) : [];
}

function songDetails(track) {
  const [, title, artist, year] = trackCatalog.get(track);
  return { title, artist, year };
}

function finish(m, now) {
  const { title, artist, year } = songDetails(m.track);
  const guesses = {};
  for (const id of m.people) {
    const guess = m.answers[id] ?? { title: "", artist: "" };
    const score = { title: musicMatch(guess.title, title), artist: musicMatch(guess.artist, artist) };
    const points = Number(score.title) + Number(score.artist);
    m.scores[id] += points;
    guesses[id] = { ...guess, ...{ correctTitle: score.title, correctArtist: score.artist, points } };
  }
  m.result = { title, artist, year, guesses };
  stage(m, "m-result", now);
}

function award(m, player, now) {
  check(player === null || m.people.includes(player), "Elige a un jugador de la partida.");
  const previous = m.result?.awardedTo;
  if (previous) m.scores[previous]--;
  if (player) m.scores[player]++;
  m.result = { ...songDetails(m.track), awardedTo: player };
  if (m.stage === "m-answer") stage(m, "m-result", now);
}

export function musicAct(room, actor, action, now) {
  const m = room.match;
  switch (m.stage) {
    case "m-ready":
      onlyHost(room, actor);
      check(action.type === "advance", "Abre la ronda para responder.");
      stage(m, "m-answer", now, room.mode === "room" ? room.settings.seconds : 0);
      break;
    case "m-answer":
      if (room.mode === "local" && action.type !== "skip-track") {
        onlyHost(room, actor);
        check(action.type === "award-track", "El DJ registra quién acertó en voz alta.");
        award(m, action.player, now);
        break;
      }
      if (action.type === "close") {
        onlyHost(room, actor);
        check(canClose(m, now), "Todavía se pueden enviar respuestas.");
        finish(m, now);
        break;
      }
      if (action.type === "skip-track") {
        onlyHost(room, actor);
        check(room.mode === "local" || !Object.keys(m.answers).length || canClose(m, now), "Ya hay respuestas. Espera a que termine el tiempo para cambiar la canción.");
        check(m.deck.length, "No quedan fragmentos para sustituir esta canción.");
        m.unavailable.push(m.track);
        const pool = tracks[room.settings.playlist] ?? [...trackCatalog.values()];
        openTrack(room, m, pool, now);
        break;
      }
      check(action.type === "song", "Envía tu respuesta.");
      check(!canClose(m, now), "Terminó el tiempo para responder.");
      const guess = { title: clean(action.title, 100), artist: clean(action.artist, 100) };
      if (m.choices) {
        check((!guess.title || m.choices.titles.includes(guess.title)) && (!guess.artist || m.choices.artists.includes(guess.artist)), "Elige una de las opciones.");
      }
      if (answer(m, actor, guess, musicPending(m, room))) finish(m, now);
      break;
    case "m-result":
      onlyHost(room, actor);
      if (room.mode === "local" && action.type === "award-track") {
        check(Object.hasOwn(m.result, "awardedTo"), "Esta ronda se puntuó con respuestas escritas.");
        award(m, action.player, now);
        break;
      }
      if (action.type === "adjust") {
        check(m.result.guesses && m.people.includes(action.player) && ["title", "artist"].includes(action.field), "No se pudo ajustar ese punto.");
        const guess = m.result.guesses[action.player];
        const key = action.field === "title" ? "correctTitle" : "correctArtist";
        guess[key] = !guess[key];
        const delta = guess[key] ? 1 : -1;
        guess.points += delta;
        m.scores[action.player] += delta;
        break;
      }
      check(action.type === "advance", "La ronda terminó.");
      if (m.round >= room.settings.rounds) stage(m, "m-end", now);
      else { m.round++; musicStart(room, m, now); }
      break;
    default: check(false, "La partida ya terminó.", 409);
  }
}

export function musicView(room, viewer) {
  const m = room.match;
  const open = m.stage === "m-answer";
  const local = room.mode === "local";
  return {
    choices: open && viewer && !local ? m.choices : null,
    audio: open ? (local ? "/api/audio/" + m.track : "/api/rooms/" + room.code + "/audio/" + m.audioKey) : null,
    deezerId: open && viewer ? m.track : null,
    djTrack: open && local ? songDetails(m.track) : null,
    result: m.result, scores: m.scores, canSkip: Boolean(m.deck.length && (local || !Object.keys(m.answers).length || m.deadline && Date.now() >= m.deadline)),
  };
}
