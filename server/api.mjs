import { check } from "../src/engine/common.mjs";
import { changeRoom, createRoom, getPlayer, joinRoom, projectRoom, roomTtl } from "../src/engine/room.mjs";
import { streamTrack } from "./music.mjs";

const symbols = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const codeFor = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), byte => symbols[byte & 31]).join("");
export const roomCode = /^[A-HJ-NP-Z2-9]{5}$/;
export const json = (value, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });

async function bodyOf(req) {
  const limit = 40_000;
  check(Number(req.headers.get("content-length") || 0) <= limit, "La solicitud es demasiado grande.", 413);
  const reader = req.body?.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  if (reader) {
    try {
      while (true) {
        const step = await reader.read();
        if (step.done) break;
        bytes += step.value.byteLength;
        if (bytes > limit) {
          await reader.cancel().catch(() => {});
          check(false, "La solicitud es demasiado grande.", 413);
        }
        text += decoder.decode(step.value, { stream: true });
      }
      text += decoder.decode();
    } finally { reader.releaseLock(); }
  }
  try { return JSON.parse(text); } catch { check(false, "La solicitud anticipaba datos JSON."); }
}

async function existing(store, code) {
  const row = await store.get(code);
  check(row && row.expires > Date.now(), "La sala no existe o caducó. Revisa el código.", 404);
  return row.room;
}

export function onlineView(room, player, realtime) {
  const view = projectRoom(room, player);
  return realtime ? { ...view, realtime: true } : view;
}

export async function api(req, store, { realtime = false, scheduleWrite = action => action() } = {}) {
  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[1] === "audio" && parts.length === 3 && req.method === "GET") return await streamTrack(Number(parts[2]), req);
    if (parts[1] === "health" && req.method === "GET") {
      await store.ping();
      return json({ ready: true });
    }
    if (parts[1] !== "rooms") return json({ message: "Ruta no disponible." }, 404);

    if (parts.length === 2 && req.method === "POST") {
      const body = await bodyOf(req);
      check(body && typeof body === "object", "Faltan los datos de la sala.");
      const room = createRoom(body.game, "room", null, body.name);
      for (let i = 0; i < 8; i++) {
        room.code = codeFor();
        if (await store.create(room, Date.now() + roomTtl)) {
          if (Math.random() < 0.1) await store.prune(Date.now());
          return json({ token: room.players[0].token, state: onlineView(room, room.host, realtime) }, 201);
        }
      }
      check(false, "No se pudo reservar un código. Inténtalo de nuevo.", 503);
    }

    const code = parts[2];
    check(roomCode.test(code ?? ""), "El código debe tener cinco caracteres.");
    const endpoint = parts[3];
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";

    if (endpoint === "audio" && parts.length === 5 && req.method === "GET") {
      const current = await existing(store, code);
      check(current.game === "music" && current.match?.stage === "m-answer" && current.match.audioKey === parts[4], "El fragmento ya no está disponible.", 404);
      return await streamTrack(current.match.track, req);
    }
    if (!endpoint && req.method === "GET") {
      const current = await existing(store, code);
      const player = getPlayer(current, token);
      check(player, "Tu sesión no está en la sala.", 403);
      const version = url.searchParams.get("since");
      if (version !== null && version === String(current.version)) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
      return json(onlineView(current, player.id, realtime));
    }
    if ((!endpoint || endpoint === "join") && parts.length <= 4 && req.method === "POST") {
      const body = await bodyOf(req);
      return await scheduleWrite(async () => {
        for (let i = 0; i < 8; i++) {
          const current = await existing(store, code);
          let player, room;
          if (endpoint === "join") {
            ({ room, player } = joinRoom(current, body?.name));
          } else {
            player = getPlayer(current, token);
            check(player, "Tu sesión no está en la sala.", 403);
            room = changeRoom(current, player.id, body);
          }
          if (await store.update(room, current.version, Date.now() + roomTtl)) {
            const state = onlineView(room, player.id, realtime);
            return json(endpoint === "join" ? { state, token: player.token } : state);
          }
        }
        check(false, "Hubo varios cambios a la vez. Intenta otra vez.", 409);
      });
    }
    return json({ message: "Ruta no disponible." }, 404);
  } catch (err) {
    if (!err.status) console.error(err);
    return json({ message: err.status ? err.message : "El servidor tardó en responder. Intenta otra vez." }, err.status ?? 503);
  }
}
