import { games, defaults, MAX_PLAYERS } from "../data/games.mjs";
import { normalize, categories } from "../data/words.mjs";
import { deckRoles, roles } from "../data/roles.mjs";
import { playlists } from "../data/tracks.mjs";
import { HOST, bounded, check, clean, inList, onlyHost, randomId } from "./common.mjs";
import { impostorAct, impostorPending, impostorStart, impostorView } from "./impostor.mjs";
import { wolfAct, wolfPending, wolfStart, wolfView } from "./wolf.mjs";
import { musicAct, musicPending, musicStart, musicView } from "./music.mjs";
import { circleAct, circlePending, circleStart, circleView } from "./circle.mjs";

export const roomTtl = 12 * 60 * 60 * 1000;

const engines = {
  wolf: { start: wolfStart, act: wolfAct, pending: wolfPending, view: wolfView },
  impostor: { start: impostorStart, act: impostorAct, pending: impostorPending, view: impostorView },
  music: { start: musicStart, act: musicAct, pending: musicPending, view: musicView },
  circle: { start: circleStart, act: circleAct, pending: circlePending, view: (room, viewer) => circleView(room.match, viewer) },
};

export function createRoom(game, mode = "local", code = null, ownerName) {
  check(Object.hasOwn(games, game), "Elige un juego del catálogo.");
  const room = { game, mode, code, host: HOST, players: [], settings: structuredClone(defaults[game]), match: null, usedWords: [], usedTracks: [], version: 0 };
  if (mode === "room") room.host = addPlayer(room, ownerName, true).id;
  return room;
}

function addPlayer(room, value, online = false) {
  check(!room.match, "Esta partida ya empezó. Puedes unirte cuando vuelvan a la sala.", 409);
  const name = clean(value, 25);
  check(name && /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(name), "Escribe tu nombre para jugar.");
  const key = normalize(name) || name;
  check(!room.players.some(player => (normalize(player.name) || player.name) === key), "Ya hay alguien con ese nombre.");
  const max = Math.min(MAX_PLAYERS, games[room.game].max) + Number(room.game === "wolf" && room.settings.moderator && online);
  check(room.players.length < max, "El grupo ya está lleno.");
  const player = { id: randomId(), name };
  if (online) player.token = randomId();
  room.players.push(player);
  return player;
}

export function joinRoom(original, value) {
  const room = structuredClone(original);
  const player = addPlayer(room, value, true);
  room.version++;
  return { room, player };
}

export function cleanSettings(game, values) {
  const d = defaults[game];
  const v = values && typeof values === "object" ? values : {};
  const seconds = bounded(v.seconds, d.seconds, 0, 300);
  if (game === "wolf") {
    const moderator = v.moderator === true;
    return {
      moderator, seconds, revealDead: v.revealDead !== false, firstSafe: v.firstSafe !== false,
      wolves: bounded(v.wolves, 0, 0, 8),
      roles: Array.isArray(v.roles) ? v.roles.filter((id, index, all) => {
        const limit = { mason: 3, vampire: 4, seer: 2 }[id] ?? 1;
        return deckRoles.includes(id) && (moderator || roles[id].auto) && all.slice(0, index).filter(seen => seen === id).length < limit;
      }).slice(0, 23) : [...d.roles],
    };
  }
  if (game === "impostor") return {
    categories: Array.isArray(v.categories) ? [...new Set(v.categories.filter(id => id === "all" || Object.hasOwn(categories, id)))].slice(0, 15) : ["all"],
    custom: typeof v.custom === "string" ? v.custom.slice(0, 12000) : "",
    hint: inList(v.hint, ["none", "category", "soft"], d.hint), seconds,
    impostors: bounded(v.impostors, 1, 1, 7), laps: bounded(v.laps, 1, 1, 4), rounds: bounded(v.rounds, 3, 1, 12),
    lastGuess: v.lastGuess !== false,
  };
  if (game === "music") return {
    playlist: inList(v.playlist, Object.keys(playlists), d.playlist),
    musicMode: inList(v.musicMode, ["choice", "free"], d.musicMode),
    oralAnswer: inList(v.oralAnswer, ["both", "title", "either"], d.oralAnswer),
    rounds: bounded(v.rounds, d.rounds, 3, 20), clip: inList(Number(v.clip), [10, 20, 30], d.clip),
    seconds,
  };
  return { seconds, lives: bounded(v.lives, d.lives, 1, 5), goal: bounded(v.goal, d.goal, 3, 12), seeds: typeof v.seeds === "string" ? v.seeds.slice(0, 100) : "" };
}

function start(room, now) {
  const { game, players, settings, host } = room;
  const { min, max } = games[game];
  const moderated = game === "wolf" && settings.moderator && room.mode === "room";
  const people = players.filter(p => !moderated || p.id !== host).map(p => p.id);
  check(people.length >= min && people.length <= max, "Este juego necesita entre " + min + " y " + max + " jugadores" + (moderated ? ", además del narrador." : "."));
  if (game === "impostor") check(settings.impostors * 2 < people.length, "Debe haber más personas con la palabra que impostores.");
  room.match = { id: randomId(), people, step: 0, round: 1, scores: Object.fromEntries(people.map(id => [id, 0])) };
  engines[game].start(room, room.match, now);
}

const localHandoffs = ["w-reveal", "w-night", "w-vote", "w-hunt", "i-reveal", "c-handoff", "c-clue"];

export function activeActor(room) {
  return room.match && localHandoffs.includes(room.match.stage) ? engines[room.game].pending(room.match, room)[0] ?? HOST : HOST;
}

export function changeRoom(original, authenticated, action, now = Date.now()) {
  check(action && typeof action === "object" && typeof action.type === "string", "No se recibió una acción válida.");
  const room = structuredClone(original);
  const local = room.mode === "local";
  const actor = local ? (["close", "skip-track", "adjust", "reset"].includes(action.type) ? HOST : activeActor(room)) : authenticated;
  const isHost = local || authenticated === room.host;

  if (action.type === "reset") {
    check(isHost, "Solo el anfitrión puede volver a los ajustes.", 403);
    check(room.match?.id === action.match, "Esta partida ya cambió.", 409);
    room.match = null;
  } else if (!room.match) {
    if (action.type === "contribute") {
      check(!local && room.game === "impostor", "Esta sala no acepta palabras.");
      const player = room.players.find(p => p.id === actor);
      check(player, "Participante no encontrado.", 403);
      player.contribution = typeof action.value === "string" ? action.value.slice(0, 500) : "";
    } else {
      onlyHost(room, actor);
      switch (action.type) {
        case "settings": room.settings = cleanSettings(room.game, action.values); break;
        case "add": check(local, "Cada persona debe unirse desde su teléfono."); addPlayer(room, action.name); break;
        case "remove":
          check(action.player !== room.host && room.players.some(p => p.id === action.player), "No se puede quitar a esa persona.");
          room.players = room.players.filter(p => p.id !== action.player);
          break;
        case "start":
          if (action.values) room.settings = cleanSettings(room.game, action.values);
          start(room, now);
          break;
        default: check(false, "Esta acción requiere una partida activa.");
      }
    }
  } else {
    check(action.match === room.match.id && action.step === room.match.step, "La ronda avanzó. Intenta desde la pantalla actual.", 409);
    engines[room.game].act(room, actor, action, now);
  }
  room.version++;
  return room;
}

export function getPlayer(room, token) {
  if (!token) return null;
  return room.players.find(p => p.token === token) ?? null;
}

export function projectRoom(room, authenticated) {
  const local = room.mode === "local";
  const actor = local ? activeActor(room) : authenticated;
  const host = local || authenticated === room.host;
  const players = room.players.map(({ id, name, contribution }) => ({ id, name, contributed: Boolean(contribution) }));
  const own = local ? null : room.players.find(p => p.id === actor);
  const { custom, seeds, ...commonSettings } = room.settings;
  const settings = host ? room.settings : commonSettings;
  const result = { code: room.code, mode: room.mode, game: room.game, you: actor, host, hostId: room.host, players, settings, ownContribution: own?.contribution ?? "", version: room.version };
  if (!room.match) return { ...result, match: null };
  const m = room.match;
  const remaining = engines[room.game].pending(m, room);
  return { ...result, match: {
    id: m.id, stage: m.stage, step: m.step, round: m.round, deadline: m.deadline,
    people: m.people, pending: remaining.length, canAct: remaining.includes(actor),
    handoff: local && localHandoffs.includes(m.stage) ? actor : null,
    ...engines[room.game].view(room, actor),
  } };
}
