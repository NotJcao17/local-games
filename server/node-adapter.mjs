import { createReadStream, mkdirSync, readFileSync, statSync } from "node:fs";
import { Readable } from "node:stream";
import { DatabaseSync } from "node:sqlite";
import { dirname, extname, resolve, sep } from "node:path";
import { api } from "./api.mjs";
import { sqliteStore } from "./storage.mjs";

export const mime = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2", ".woff": "font/woff", ".webp": "image/webp", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
};

export function openStore() {
  const file = resolve(process.env.RONDA_DB_PATH || ".ronda/rooms.sqlite");
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;");
  db.exec(readFileSync(new URL("../drizzle/0000_rooms.sql", import.meta.url), "utf8"));
  return sqliteStore(db);
}

export function apiMiddleware(store) {
  return async (incoming, outgoing, next) => {
    if (!incoming.url.startsWith("/api/")) return next();
    const url = new URL(incoming.url, "http://localhost");
    const method = incoming.method;
    const options = { method, headers: incoming.headers };
    if (method !== "GET" && method !== "HEAD") {
      options.duplex = "half";
      options.body = Readable.toWeb(incoming);
    }
    const response = await api(new Request(url, options), store);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (!response.body) return outgoing.end();
    const stream = Readable.fromWeb(response.body);
    outgoing.on("close", () => stream.destroy());
    stream.on("error", () => outgoing.destroy());
    stream.pipe(outgoing);
  };
}

export function staticResponse(request, response) {
  const root = resolve("dist/client");
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname); }
  catch { response.writeHead(400); return response.end(); }
  const path = resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!path.startsWith(root + sep) || !mime[extname(path)]) {
    response.writeHead(404);
    return response.end();
  }
  let info;
  try { info = statSync(path); } catch { response.writeHead(404); return response.end(); }
  if (!info.isFile()) { response.writeHead(404); return response.end(); }
  response.writeHead(200, { "Content-Type": mime[extname(path)], "Content-Length": info.size });
  if (request.method === "HEAD") return response.end();
  const stream = createReadStream(path);
  stream.on("error", () => response.destroy());
  stream.pipe(response);
}
