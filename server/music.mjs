import { trackCatalog, musicMatch } from "../src/engine/music.mjs";

const origin = "https://api.deezer.com";
const previews = new Map();

async function get(path) {
  try {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(5500) });
    if (!response.ok) return null;
    const data = await response.json();
    return data.error ? null : data;
  } catch {
    return null;
  }
}

function expected(url) {
  try {
    const target = new URL(url);
    return target.protocol === "https:" && /(^|\.)(dzcdn\.net|deezer\.com)$/.test(target.hostname);
  } catch {
    return false;
  }
}

async function previewFor(id) {
  const cached = previews.get(id);
  if (cached && Date.now() < cached.until) return cached.url;
  const track = await get("/track/" + id);
  let url = track?.preview;
  if (!expected(url)) {
    const [, title, artist] = trackCatalog.get(id);
    const search = await get("/search?limit=20&q=" + encodeURIComponent(artist + " " + title));
    url = search?.data?.find(t => expected(t.preview) && musicMatch(t.artist?.name, artist) && musicMatch(t.title, title)
      && (!t.title_version || /remaster|radio edit|single version/i.test(t.title_version))
      && (!track?.duration || Math.abs(t.duration - track.duration) <= 5))?.preview;
  }
  if (!expected(url)) return null;
  if (previews.size >= 200) previews.delete(previews.keys().next().value);
  previews.set(id, { url, until: Date.now() + 40 * 60 * 1000 });
  return url;
}

export async function streamTrack(id, request) {
  if (!trackCatalog.has(id)) return new Response("Canción no disponible", { status: 404 });
  for (let attempt = 0; attempt < 2; attempt++) {
    const url = await previewFor(id);
    if (!url) break;
    const headers = {};
    const range = request.headers.get("range");
    if (range && /^bytes=\d+-\d*$/.test(range)) headers.range = range;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers, redirect: "error" });
      if (response.ok || response.status === 416) {
        const outgoing = new Headers({ "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=300" });
        for (const key of ["Content-Range", "Content-Length", "Accept-Ranges"]) {
          if (response.headers.has(key)) outgoing.set(key, response.headers.get(key));
        }
        return new Response(response.body, { status: response.status, headers: outgoing });
      }
      await response.body?.cancel();
    } catch { /* Refresh the signed provider URL once. */ }
    previews.delete(id);
  }
  return new Response("Este fragmento de Deezer no está disponible.", { status: 502, headers: { "Cache-Control": "no-store" } });
}
