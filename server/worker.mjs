import { api } from "./api.mjs";
import { d1Store } from "./storage.mjs";
import { assets } from "ronda:assets";

function staticAsset(req, path) {
  const asset = assets[path === "/" ? "/index.html" : path];
  if (!asset) return new Response("No encontramos esa página.", { status: 404 });
  const [type, base64] = asset;
  const headers = {
    "Content-Type": type,
    "Cache-Control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  };
  const body = req.method === "HEAD" ? null : Uint8Array.from(atob(base64), char => char.charCodeAt(0));
  return new Response(body, { headers });
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith("/api/")) return staticAsset(req, pathname);
    if (pathname.startsWith("/api/audio/")) return await api(req, null);
    const db = env.DB;
    if (!db) return Response.json({ message: "El servidor de salas no tiene una base de datos configurada." }, { status: 503 });
    return await api(req, d1Store(db));
  },
};
