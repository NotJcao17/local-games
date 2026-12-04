import { useEffect, useState } from "react";
import { ArrowUpRight, Check, CircleHelp, Clock3, Eye, EyeOff, Gamepad2, UsersRound } from "lucide-react";
import { games } from "../data/games.mjs";

export function Brand({ small = false }) {
  return <a href="#/" className={"brand" + (small ? " brand-small" : "")} aria-label="Ronda, inicio"><img src="/ronda.svg" alt="" width="36" height="36" /><span>ronda<span className="brand-period">.</span></span></a>;
}

export function Button({ children, variant = "primary", icon: Icon, ...props }) {
  return <button className={"button " + variant} {...props}>{Icon && <Icon size={19} aria-hidden="true" />}{children}</button>;
}

export function GameMeta({ game }) {
  return <div className="game-meta"><span><UsersRound size={16} aria-hidden="true" />{game.min}–{game.max}</span><span><Clock3 size={16} aria-hidden="true" />{game.time}</span></div>;
}

export function GameCard({ id, game }) {
  return <a href={"#/juego/" + id} className={"game-card " + game.theme}>
    <div className="card-image"><img src={"/art/" + id + ".webp"} alt="" width="764" height="508" /></div>
    <div className="card-content">
      <div className="card-type">{game.genre}</div>
      <h3>{game.name}</h3>
      <p>{game.description}</p>
      <div className="card-bottom"><GameMeta game={game} /><span className="card-launch" aria-hidden="true"><ArrowUpRight size={21} /></span></div>
    </div>
  </a>;
}

export function Rulebook({ id, open = false }) {
  const game = games[id];
  return <details className="rules" open={open || undefined}>
    <summary><CircleHelp size={20} aria-hidden="true" /> Cómo se juega</summary>
    <ol>{game.rules.map(line => <li key={line}>{line}</li>)}</ol>
  </details>;
}

export function Field({ label, help, children }) {
  return <label className="field"><span>{label}</span>{children}{help && <small>{help}</small>}</label>;
}

export function Toggle({ label, help, checked, onChange }) {
  return <label className="toggle"><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} /><span><strong>{label}</strong>{help && <small>{help}</small>}</span></label>;
}

export function ErrorLine({ message }) {
  return message ? <p className="error-line" role="alert">{message}</p> : null;
}

export function Timer({ deadline }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [deadline]);
  if (!deadline) return null;
  const s = Math.max(0, Math.ceil((deadline - now) / 1000));
  return <div className={"timer" + (s < 11 ? " timer-late" : "")} aria-label={s ? "Tiempo restante" : "Tiempo agotado"}><Clock3 size={18} aria-hidden="true" />{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</div>;
}

export function useExpired(deadline) {
  const [, update] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const time = Math.max(0, deadline - Date.now());
    const timer = setTimeout(() => update(x => x + 1), time + 25);
    return () => clearTimeout(timer);
  }, [deadline]);
  return Boolean(deadline && Date.now() >= deadline);
}

export function Wait({ children, text = "Esta pantalla se actualizará con la sala." }) {
  return <div className="stage-content waiting"><span className="wait-symbol" aria-hidden="true"><Gamepad2 size={26} /></span><h2>{children}</h2><p>{text}</p></div>;
}

export function Handoff({ name, title = "Pásale el teléfono a", children }) {
  return <div className="stage-content"><span className="wait-symbol" aria-hidden="true"><EyeOff size={26} /></span>{name ? <><p>{title}</p><h2 className="big-word">{name}</h2></> : <h2>{title}</h2>}<p>Que solo mire la pantalla la persona de este turno.</p>{children}</div>;
}

export function PrivateCard({ name, label = "Tu tarjeta es privada", children }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onHide = () => { if (document.hidden) setOpen(false); };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);
  return open ? <div className="private-card"><div className="private-label"><span><Eye size={17} aria-hidden="true" /> {label}</span><button className="text-button" onClick={() => setOpen(false)}>Ocultar</button></div>{children}</div>
    : <Handoff name={name} title={name ? undefined : label}><Button icon={Eye} onClick={() => setOpen(true)}>Destapar</Button></Handoff>;
}

export function Scoreboard({ players, scores, title = "Marcador" }) {
  const ranking = players.filter(p => Object.hasOwn(scores, p.id)).sort((a, b) => scores[b.id] - scores[a.id]);
  return <section className="scoreboard"><h3>{title}</h3>
    <ol>{ranking.map((p, i) => <li key={p.id}><span className="rank">{ranking.findIndex(other => scores[other.id] === scores[p.id]) + 1}</span><span>{p.name}</span><strong>{scores[p.id]} {scores[p.id] === 1 ? "pt" : "pts"}</strong>{i === 0 && <Check size={16} className="rank-check" aria-hidden="true" />}</li>)}</ol>
  </section>;
}

export function PersonChoices({ players, selected = [], onChoice, enabled, passText }) {
  return <div className="choices">
    {players.map(p => <button type="button" key={p.id} className={"choice" + (selected.includes(p.id) ? " chosen" : "")} aria-pressed={selected.includes(p.id)} onClick={() => onChoice(p.id)} disabled={!enabled}>
      <span className="avatar">{Array.from(p.name)[0].toLocaleUpperCase("es")}</span>{p.name}{selected.includes(p.id) && <Check size={17} aria-hidden="true" />}
    </button>)}
    {passText && <button type="button" className={"choice" + (selected.includes("-") ? " chosen" : "")} aria-pressed={selected.includes("-")} disabled={!enabled} onClick={() => onChoice("-")}>{passText}</button>}
  </div>;
}
