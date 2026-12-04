import { useEffect, useRef, useState } from "react";
import { Copy, DoorOpen, Link, UsersRound } from "lucide-react";
import { games } from "../data/games.mjs";
import { Button, ErrorLine, Field, Wait } from "./shared.jsx";

export function readStorage(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export function writeStorage(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* Private browsers may restrict persistence. */ }
}
const sessionKey = code => "ronda:session:" + code;
export const cleanCode = code => code.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "").slice(0, 5);

async function request(path, { method = "GET", token, body, signal, timeout = 12000 } = {}) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, timeout);
  try {
    const res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: controller.signal, cache: "no-store" });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw Object.assign(new Error(data?.message ?? "No se pudo conectar con la sala. Intenta de nuevo."), { status: res.status });
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw new Error("No se pudo conectar con la sala. Revisa tu conexión e inténtalo de nuevo.");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

const memoryTokens = new Map();
function saveSession(data) {
  const code = data.state.code;
  memoryTokens.set(code, data.token);
  writeStorage(sessionKey(code), data.token);
  location.hash = "/sala/" + code;
}

export function OnlineForm({ game, invite }) {
  const [code, setCode] = useState(invite ?? "");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const path = game ? "/api/rooms" : "/api/rooms/" + code + "/join";
      saveSession(await request(path, { method: "POST", body: { name, ...(game ? { game } : {}) }, timeout: 15000 }));
      if (invite) window.dispatchEvent(new CustomEvent("ronda-session"));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return <main className="container narrow entry-page">
    <span className="wait-symbol" aria-hidden="true">{game ? <UsersRound size={29} /> : <DoorOpen size={29} />}</span>
    <h1>{game ? "Crea una sala" : "Únete a la partida"}</h1>
    <p>{game ? games[game].name + " · Comparte el código y empiecen cuando estén todos." : "Escribe el código que te pasó el anfitrión."}</p>
    <form onSubmit={submit} className="form-stack">
      {!game && <Field label="Código de sala"><input value={code} className="room-code-input" onChange={e => setCode(cleanCode(e.target.value))} autoCapitalize="characters" spellCheck={false} autoComplete="off" required minLength={5} maxLength={5} /></Field>}
      <Field label="Tu nombre"><input value={name} onChange={e => setName(e.target.value)} placeholder="Ej. Dani" maxLength={25} autoComplete="nickname" required /></Field>
      <ErrorLine message={error} />
      <Button disabled={busy || !name.trim() || !game && code.length !== 5}>{busy ? "Conectando…" : game ? "Crear sala" : "Unirme a la sala"}</Button>
    </form>
  </main>;
}

export function OnlineRoom({ code, render }) {
  const [token, setToken] = useState(() => memoryTokens.get(code) ?? readStorage(sessionKey(code)));
  const [state, setState] = useState(null);
  const [fatal, setFatal] = useState("");
  const [connection, setConnection] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const version = useRef(null);
  const lock = useRef(false);
  const path = "/api/rooms/" + code;
  function accept(next) {
    if (!next || version.current !== null && next.version < version.current) return;
    version.current = next.version;
    setState(next);
  }
  useEffect(() => {
    const refresh = () => setToken(memoryTokens.get(code) ?? readStorage(sessionKey(code)));
    window.addEventListener("ronda-session", refresh);
    return () => window.removeEventListener("ronda-session", refresh);
  }, [code]);
  useEffect(() => {
    if (!token) return;
    let live = true;
    let pending = false;
    const controller = new AbortController();
    async function poll() {
      if (!live || pending || document.hidden) return;
      pending = true;
      try {
        const url = path + (version.current === null ? "" : "?since=" + version.current);
        const next = await request(url, { token, signal: controller.signal, timeout: 8000 });
        if (live) { setConnection(""); accept(next); }
      } catch (e) {
        if (!live) return;
        if ([403, 404].includes(e.status)) {
          memoryTokens.delete(code);
          writeStorage(sessionKey(code), null);
          setFatal(e.message);
          clearInterval(interval);
        } else setConnection("Se perdió la conexión. Intentando reconectar…");
      } finally { pending = false; }
    }
    const interval = setInterval(poll, 1200);
    poll();
    document.addEventListener("visibilitychange", poll);
    return () => {
      live = false;
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [code, path, token]);
  if (fatal) return <main className="container narrow entry-page"><h1>Sala no disponible</h1><ErrorLine message={fatal} /><a className="button primary" href="#/unirme">Volver a unirme</a></main>;
  if (!token) return <OnlineForm key={code} invite={code} />;
  if (!state) return <main className="container narrow entry-page"><Wait text={connection || "Buscando a los jugadores…"}>Conectando a la sala</Wait></main>;
  async function send(action) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const data = state.match ? { ...action, match: state.match.id, step: state.match.step } : action;
      accept(await request(path, { token, method: "POST", body: data }));
      return true;
    } catch (e) { setError(e.message); return false; }
    finally { lock.current = false; setBusy(false); }
  }
  return render({ state, send, busy, error, connection });
}

export function Invite({ code }) {
  const [feedback, setFeedback] = useState("");
  async function copy(link) {
    const value = link ? location.origin + location.pathname + "#/sala/" + code : code;
    try {
      if (link && navigator.share) { await navigator.share({ title: "Juega en Ronda", url: value }); return; }
      if (!navigator.clipboard) {
        window.prompt(link ? "Copia el enlace de la sala" : "Copia el código de la sala", value);
        return;
      }
      await navigator.clipboard.writeText(value);
      setFeedback(link ? "Enlace copiado." : "Código copiado.");
    } catch (e) { if (e.name !== "AbortError") setFeedback("Comparte el código de arriba."); }
  }
  return <div className="invite"><p>Código de sala</p><strong>{code}</strong><div className="actions">
    <Button variant="outline" icon={Copy} onClick={() => copy(false)}>Copiar código</Button>
    <Button variant="outline" icon={Link} onClick={() => copy(true)}>Compartir enlace</Button>
  </div><span role="status" className="copy-status">{feedback}</span></div>;
}
