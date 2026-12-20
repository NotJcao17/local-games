import { DurableObject } from "cloudflare:workers";
import { api, json, onlineView, roomCode } from "./api.mjs";
import { d1Store } from "./storage.mjs";
import { getPlayer } from "../src/engine/room.mjs";

const protocol = "ronda.v1";
const sessionToken = /^\d{1,10}(?:-\d{1,10}){3}$/;
const live = { realtime: true };

function routeFor(request, path) {
  const { method } = request;
  if (path === "/api/rooms" && method === "POST") return { limit: "CREATE_LIMIT" };
  if (path === "/api/health" && method === "GET") return { limit: "ROOM_LIMIT" };
  if (method === "GET" && /^\/api\/audio\/\d{1,12}$/.test(path)) return { limit: "AUDIO_LIMIT" };
  const [, code, suffix] = path.match(/^\/api\/rooms\/([^/]+)(\/.*)?$/) ?? [];
  if (!roomCode.test(code ?? "")) return null;
  if (suffix === "/join" && method === "POST") return { code, limit: "JOIN_LIMIT" };
  if (suffix === "/events" && method === "GET") return { code, socket: true, limit: "JOIN_LIMIT" };
  if (suffix && method === "GET" && /^\/audio\/\d{1,10}(?:-\d{1,10}){3}$/.test(suffix)) return { code, limit: "AUDIO_LIMIT" };
  if (!suffix && (method === "GET" || method === "POST")) return { code, auth: true, limit: "ROOM_LIMIT" };
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    const route = routeFor(request, url.pathname);
    if (!route) return json({ message: "Ruta no disponible." }, 404);
    const origin = request.headers.get("Origin");
    if ((route.socket || request.method === "POST" && origin) && origin !== url.origin) {
      return json({ message: "La solicitud debe hacerse desde Ronda." }, 403);
    }
    const limiter = env[route.limit];
    const ip = request.headers.get("CF-Connecting-IP") ?? "local";
    if (!(await limiter.limit({ key: ip })).success) {
      return json({ message: "Hubo demasiadas solicitudes. Espera un momento e inténtalo de nuevo." }, 429);
    }
    if (route.auth && !sessionToken.test(request.headers.get("Authorization")?.replace(/^Bearer /, "") ?? "")) {
      return json({ message: "Tu sesión no está en la sala." }, 403);
    }
    if (route.code && route.limit !== "AUDIO_LIMIT") return env.ROOMS.getByName(route.code).fetch(request);
    return api(request, d1Store(env.DB), live);
  },
};

export class RoomUpdates extends DurableObject {
  writes = Promise.resolve();

  scheduleWrite(action) {
    const result = this.writes.then(action);
    this.writes = result.catch(() => {});
    return result;
  }

  async fetch(request) {
    const database = d1Store(this.env.DB);
    const { pathname } = new URL(request.url);
    if (pathname.endsWith("/events")) return this.connect(request, database, pathname.split("/")[3]);
    return api(request, {
      ...database,
      update: async (room, prior, expires) => {
        const saved = await database.update(room, prior, expires);
        if (saved) this.broadcast(room);
        return saved;
      },
    }, { ...live, scheduleWrite: action => this.scheduleWrite(action) });
  }

  async connect(request, database, code) {
    const [version, token] = (request.headers.get("Sec-WebSocket-Protocol") ?? "").split(",").map(value => value.trim());
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return json({ message: "Se requiere una conexión de sala." }, 426);
    if (version !== protocol || !sessionToken.test(token ?? "")) return json({ message: "Tu sesión no está en la sala." }, 403);
    const row = await database.get(code);
    const player = row?.expires > Date.now() ? getPlayer(row.room, token) : null;
    if (!player) return json({ message: "Tu sesión no está en la sala." }, 403);
    if (this.ctx.getWebSockets(player.id).length >= 3) return json({ message: "Ya tienes esta sala abierta en varias pestañas." }, 429);

    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [player.id]);
    server.serializeAttachment(player.id);
    this.notify(server, row.room);
    // Recover a change committed while the session was being validated.
    this.ctx.waitUntil(database.get(code).then(latest => {
      if (latest && latest.room.version > row.room.version) this.notify(server, latest.room);
    }).catch(() => {}));
    return new Response(null, { status: 101, webSocket: client, headers: { "Sec-WebSocket-Protocol": protocol } });
  }

  notify(socket, room) {
    if (socket.readyState !== WebSocket.OPEN) return;
    const player = socket.deserializeAttachment();
    if (!room.players.some(p => p.id === player)) {
      socket.close(4403, "Tu sesión terminó.");
      return;
    }
    socket.send(JSON.stringify(onlineView(room, player, true)));
  }

  broadcast(room) {
    for (const socket of this.ctx.getWebSockets()) {
      try { this.notify(socket, room); } catch { /* A client can disconnect during delivery. */ }
    }
  }

  webSocketMessage(socket) {
    socket.close(1008, "Envía las jugadas desde el juego.");
  }
}
