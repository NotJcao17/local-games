import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ChevronLeft, CircleHelp, Flag, Menu, Smartphone, UsersRound, X } from "lucide-react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import "./style.css";
import { games } from "./data/games.mjs";
import { changeRoom, createRoom, projectRoom } from "./engine/room.mjs";
import { Brand, Button, ErrorLine, Rulebook, Timer, useExpired } from "./ui/shared.jsx";
import { GameMenu, Home } from "./ui/home.jsx";
import { OnlineForm, OnlineRoom, readStorage, writeStorage } from "./ui/online.jsx";
import { Lobby } from "./ui/lobby.jsx";
import { Impostor } from "./ui/play-impostor.jsx";
import { Wolf } from "./ui/play-wolf.jsx";
import { Music } from "./ui/play-music.jsx";
import { CircleGame } from "./ui/play-circle.jsx";

const views = { wolf: Wolf, music: Music, impostor: Impostor, circle: CircleGame };

function SubHeader({ back = "#/", label = "Inicio" }) {
  return <header className="site-header"><div className="container topline">
    <Brand /><a href={back} className="nav-text back-link"><ChevronLeft size={19} aria-hidden="true" />{label}</a>
  </div></header>;
}

function SettingsDialog({ state, reset }) {
  const ref = useRef(null);
  const [confirm, setConfirm] = useState(false);
  function close() { setConfirm(false); ref.current?.close(); }
  return <>
    <Button variant="outline" icon={Menu} onClick={() => ref.current.showModal()}>Partida</Button>
    <dialog ref={ref} className="play-dialog" onClose={() => setConfirm(false)} onClick={e => { if (e.target === ref.current) close(); }}>
      <div className="dialog-inner">
        <div className="section-title"><h2>Partida</h2><button className="icon-button" aria-label="Cerrar menú" onClick={close}><X size={22} /></button></div>
        <Rulebook id={state.game} />
        {state.host && (confirm ? <div className="form-stack"><p>¿Terminar la partida y volver a los ajustes? Se perderá este marcador.</p><div className="actions"><Button icon={Flag} onClick={async () => { await reset(); close(); }}>Terminar partida</Button><Button variant="outline" onClick={() => setConfirm(false)}>Seguir jugando</Button></div></div> : <Button variant="outline" onClick={() => setConfirm(true)}>Terminar partida</Button>)}
        <a className="text-button" href="#/">Salir al inicio</a>
      </div>
    </dialog>
  </>;
}

const stageNames = {
  "i-reveal": "Tarjetas secretas", "i-discuss": "Pistas", "i-vote": "Votación", "i-guess": "Último intento", "i-result": "Resultado",
  "w-reveal": "Reparto", "w-dusk": "Anochecer", "w-day": "Debate", "w-night": "Noche", "w-vote": "Votación", "w-hunt": "Última acción", "w-m-night": "Noche", "w-m-day": "Día",
  "m-ready": "Escucha", "m-answer": "Respuestas", "m-result": "Resultado",
  "c-handoff": "Turno de pista", "c-clue": "Palabra secreta", "c-place": "Elegir hueco", "c-tie": "Desempate", "c-result": "Resultado",
};
const tableStageNames = { "i-vote": "Señalamiento", "m-answer": "Escucha" };

function GamePlay({ state, send, busy, error, connection }) {
  const m = state.match;
  const expired = useExpired(m.deadline);
  const content = useRef(null);
  const PlayView = views[state.game];
  const local = state.mode === "local";
  const name = id => state.players.find(p => p.id === id)?.name ?? "—";
  const reset = () => send({ type: "reset" });
  const next = () => send({ type: "advance" });
  const matchKey = [m.id, m.step, m.handoff].join(":");
  useEffect(() => {
    window.scrollTo(0, 0);
    content.current?.focus({ preventScroll: true });
  }, [matchKey]);
  return <main className={"container play " + state.game}>
    <div className="play-bar">
      <div><p className="context-line">{local ? <Smartphone size={17} /> : <UsersRound size={17} />}{local ? "Un solo celular" : "Sala " + state.code}{!local && " · " + name(state.you)}</p><h1>{games[state.game].name}</h1></div>
      <SettingsDialog state={state} reset={reset} />
    </div>
    {connection && <p role="status" className="connection">{connection}</p>}
    <div className="play-layout">
      <section aria-label="Turno actual" className="stage" ref={content} tabIndex={-1}>
        <div className="stage-head"><span>{state.game === "wolf" ? "Noche " + m.night : state.game === "circle" ? "Turno " + m.round : "Ronda " + m.round + " de " + state.settings.rounds} <span className="separator">/</span> {(local ? tableStageNames[m.stage] : null) ?? stageNames[m.stage] ?? "Final"}</span><Timer key={m.deadline} deadline={m.deadline} /></div>
        <ErrorLine message={error} />
        <PlayView key={matchKey} {...{ state, send, busy, expired, next, reset, name }} />
      </section>
      <aside className="play-aside">
        <img src={"/art/" + state.game + ".webp"} alt="" width="764" height="508" />
        <div className="aside-players"><div className="section-title"><h2>En la partida</h2><span>{m.alive?.length ?? m.people.length}</span></div>
          <ul>{state.players.filter(p => m.people.includes(p.id)).map((p, index) => <li key={p.id} className={m.alive && !m.alive.includes(p.id) ? "eliminated" : ""}><span className={"avatar avatar-" + index % 4}>{Array.from(p.name)[0].toLocaleUpperCase("es")}</span><span>{p.name}</span></li>)}</ul>
        </div>
        {m.ownRole && <details className="rules private-details"><summary>Consultar mi rol</summary><p><strong>{m.ownRole.name}</strong> · {m.ownRole.description}</p></details>}
        {m.ownCard && <details className="rules private-details" key={m.step}><summary>Consultar mi tarjeta</summary><p><strong>{m.ownCard.isImpostor ? "Impostor" : m.ownCard.word}</strong>{m.ownCard.hint && " · " + m.ownCard.hint}</p></details>}
        <button className="text-button help-shortcut" onClick={() => document.querySelector(".play-dialog").showModal()}><CircleHelp size={18} /> Ver reglas o salir</button>
      </aside>
    </div>
  </main>;
}

function RoomScreen(props) {
  return props.state.match ? <GamePlay {...props} /> : <Lobby key={props.state.code ?? props.state.game} {...props} />;
}

function LocalRoom({ game }) {
  const storageKey = "ronda:local:" + game;
  const [room, setRoom] = useState(() => readStorage(storageKey) ?? createRoom(game));
  const [error, setError] = useState("");
  const current = useRef(room);
  async function send(action) {
    setError("");
    try {
      const now = current.current;
      const data = now.match ? { ...action, match: now.match.id, step: now.match.step } : action;
      const next = changeRoom(now, null, data);
      current.current = next;
      setRoom(next);
      writeStorage(storageKey, next);
      return true;
    } catch (e) { setError(e.message); return false; }
  }
  return <RoomScreen state={projectRoom(room)} send={send} error={error} busy={false} />;
}

function deriveRoute() { return location.hash.replace(/^#\/?/, "").split("/"); }

function App() {
  const [route, setRoute] = useState(deriveRoute);
  const [page, value] = route;
  const game = Object.hasOwn(games, value) ? value : null;
  useEffect(() => {
    const read = () => { setRoute(deriveRoute()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => { document.title = game ? games[game].name + " · Ronda" : "Ronda — Juegos de sobremesa"; }, [game]);
  if (!page) return <Home />;
  if (page === "juego" && game) return <><SubHeader /><GameMenu id={game} /></>;
  if (page === "local" && game) return <><SubHeader back={"#/juego/" + game} label="Cambiar modo" /><LocalRoom key={game} game={game} /></>;
  if (page === "crear" && game) return <><SubHeader back={"#/juego/" + game} label="Cambiar modo" /><OnlineForm game={game} /></>;
  if (page === "sala" && /^[A-HJ-NP-Z2-9]{5}$/.test(value ?? "")) return <><SubHeader /><OnlineRoom key={value} code={value} render={props => <RoomScreen {...props} />} /></>;
  if (page === "unirme") return <><SubHeader /><OnlineForm /></>;
  return <><SubHeader /><main className="container narrow entry-page"><h1>No encontramos esa página</h1><a href="#/" className="button primary">Volver a los juegos</a></main></>;
}

createRoot(document.getElementById("root")).render(<App />);
