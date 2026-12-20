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
      <Button disabled={busy || !name.trim() || (!game && code.length !== 5)}>{busy ? "Conectando…" : game ? "Crear sala" : "Unirme a la sala"}</Button>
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
    let realtime = false;
    let socket;
    let receiving = false;
    let reconnectTimer;
    let socketTimer;
    let delay = 1000;
    const controller = new AbortController();

    function disconnect() {
      clearTimeout(socketTimer);
      const current = socket;
      socket = null;
      receiving = false;
      current?.close();
    }

    function stop() {
      live = false;
      clearInterval(interval);
      clearTimeout(reconnectTimer);
      controller.abort();
      disconnect();
    }

    function endSession(message) {
      stop();
      memoryTokens.delete(code);
      writeStorage(sessionKey(code), null);
      setFatal(message);
    }

    function connect() {
      if (!live || !realtime || socket || document.hidden || !navigator.onLine || typeof WebSocket === "undefined") return;
      const url = new URL(path + "/events", location.href);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const channel = new WebSocket(url, ["ronda.v1", token]);
      socket = channel;
      socketTimer = setTimeout(() => channel.close(), 8000);
      channel.onmessage = event => {
        if (!live || socket !== channel) return;
        let snapshot;
        try { snapshot = JSON.parse(event.data); } catch { return; }
        if (!snapshot || snapshot.code !== code || !Number.isSafeInteger(snapshot.version)) return;
        clearTimeout(socketTimer);
        receiving = true;
        delay = 1000;
        accept(snapshot);
        setConnection("");
      };
      channel.onclose = event => {
        if (!live || socket !== channel) return;
        clearTimeout(socketTimer);
        socket = null;
        receiving = false;
        if (event.code === 4403) return endSession("Tu sesión terminó. Puedes volver a unirte si la sala sigue abierta.");
        setConnection("Reconectando con la sala…");
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 30000);
      };
    }

    async function sync() {
      if (!live || pending || receiving || document.hidden || !navigator.onLine) return;
      pending = true;
      try {
        const url = path + (version.current === null ? "" : "?since=" + version.current);
        const next = await request(url, { token, signal: controller.signal, timeout: 8000 });
        if (!live) return;
        accept(next);
        setConnection("");
        if (next?.realtime && !realtime) {
          realtime = true;
          clearInterval(interval);
          interval = setInterval(sync, 15000);
          connect();
        }
      } catch (e) {
        if (!live) return;
        if ([403, 404].includes(e.status)) {
          endSession(e.message);
        } else setConnection("Se perdió la conexión. Intentando reconectar…");
      } finally { pending = false; }
    }

    function resume() {
      void sync();
      connect();
    }

    function offline() {
      disconnect();
      setConnection("Se perdió la conexión. Intentando reconectar…");
    }

    let interval = setInterval(sync, 1200);
    resume();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    window.addEventListener("offline", offline);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", offline);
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
