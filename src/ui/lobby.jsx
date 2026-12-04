import { useState } from "react";
import { CircleHelp, Play, Plus, Settings2, Smartphone, UserRound, UserRoundMinus, UsersRound } from "lucide-react";
import { games } from "../data/games.mjs";
import { categories, customWords, words } from "../data/words.mjs";
import { deckRoles, roles, teamLabels } from "../data/roles.mjs";
import { playlists } from "../data/tracks.mjs";
import { Invite } from "./online.jsx";
import { Button, ErrorLine, Field, GameMeta, Rulebook, Toggle } from "./shared.jsx";

function NumberField({ label, value, onChange, min, max, help }) {
  return <Field label={label} help={help}><input type="number" inputMode="numeric" min={min} max={max} value={value} onChange={event => onChange(event.target.value === "" ? "" : Number(event.target.value))} required /></Field>;
}
const timing = [[0, "Sin reloj"], ...[20, 30, 45, 60, 90, 120, 180, 240, 300].map(n => [n, n + " s"])];
function SelectField({ label, value, onChange, options, help }) {
  return <Field label={label} help={help}><select value={value} onChange={event => onChange(event.target.value)}>{options.map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></Field>;
}
function TimeField({ label = "Tiempo por fase", value, apply }) {
  return <SelectField label={label} value={value} onChange={v => apply("seconds", Number(v))} options={timing} />;
}

function ImpostorSettings({ draft: d, apply }) {
  const count = customWords(d.custom).length;
  function select(id) {
    const chosen = d.categories.includes(id);
    apply("categories", id === "all" ? chosen ? [] : ["all"] : chosen ? d.categories.filter(c => c !== id) : [...d.categories.filter(c => c !== "all"), id]);
  }
  return <>
    <div className="field-grid">
      <NumberField label="Impostores" value={d.impostors} min={1} max={7} onChange={v => apply("impostors", v)} />
      <NumberField label="Rondas" value={d.rounds} min={1} max={12} onChange={v => apply("rounds", v)} />
      <NumberField label="Vueltas de pistas" value={d.laps} min={1} max={4} onChange={v => apply("laps", v)} />
      <TimeField label="Reloj para dar pistas" value={d.seconds} apply={apply} />
    </div>
    <SelectField label="Pista privada para el impostor" value={d.hint} onChange={v => apply("hint", v)} options={[["none", "Sin pista"], ["category", "La categoría"], ["soft", "Una pista más específica"]]} />
    <fieldset className="category-field"><legend>Categorías</legend>
      <p>{words.length} palabras incluidas. Deja las categorías sin marcar para jugar solo con las suyas.</p>
      <div className="pill-list"><button className="pill" type="button" aria-pressed={d.categories.includes("all")} onClick={() => select("all")}>Todas</button>
        {Object.entries(categories).map(([key, label]) => <button className="pill" type="button" key={key} aria-pressed={d.categories.includes(key)} onClick={() => select(key)}>{label}</button>)}</div>
    </fieldset>
    <Field label={"Palabras del grupo" + (count ? " · " + count : "")} help="Una por línea. Puedes añadir una pista separada con |.">
      <textarea value={d.custom} maxLength={12000} onChange={e => apply("custom", e.target.value)} placeholder={"chamoy | dulce y picante\nmaratón | carrera"} rows={4} />
    </Field>
    <Toggle label="Último intento" help="Si descubren a todos los impostores, aún pueden ganar adivinando la palabra." checked={d.lastGuess} onChange={v => apply("lastGuess", v)} />
  </>;
}

function MusicSettings({ draft: d, apply, online }) {
  return <>
    <SelectField label="Selección musical" value={d.playlist} onChange={v => apply("playlist", v)} options={Object.entries(playlists)} />
    {online ? <SelectField label="Tipo de respuesta" value={d.musicMode} onChange={v => apply("musicMode", v)} options={[["choice", "Opción múltiple"], ["free", "Escribir título y artista"]]} /> :
      <SelectField label="Qué vale el punto" value={d.oralAnswer ?? "both"} onChange={v => apply("oralAnswer", v)} options={[["both", "Título y artista"], ["title", "Solo el título"], ["either", "Título o artista"]]} help="El DJ comprueba lo que digan en voz alta y registra a quien acertó primero." />}
    <div className="field-grid">
      <NumberField label="Canciones" value={d.rounds} min={3} max={20} onChange={v => apply("rounds", v)} />
      <SelectField label="Duración del fragmento" value={d.clip} onChange={v => apply("clip", Number(v))} options={[[10, "10 s"], [20, "20 s"], [30, "30 s"]]} />
      {online && <TimeField label="Reloj para responder" value={d.seconds} apply={apply} />}
    </div>
    <p className="field-note">Los fragmentos vienen de Deezer. La disponibilidad puede variar según la canción.</p>
  </>;
}

function CircleSettings({ draft: d, apply }) {
  return <>
    <div className="field-grid">
      <NumberField label="Aciertos para ganar" value={d.goal} min={3} max={12} onChange={v => apply("goal", v)} />
      <NumberField label="Vidas del grupo" value={d.lives} min={1} max={5} onChange={v => apply("lives", v)} />
      <TimeField label="Reloj por fase" value={d.seconds} apply={apply} />
    </div>
    <Field label="Palabras iniciales" help="Escribe tres palabras distintas, separadas por comas, o deja que Ronda elija.">
      <input value={d.seeds} maxLength={100} onChange={e => apply("seeds", e.target.value)} placeholder="Pan, Luna, Montaña" />
    </Field>
  </>;
}

export function RoleReference({ full = false }) {
  const list = full ? Object.values(roles) : Object.values(roles).filter(role => role.auto);
  return <div className="role-reference">{list.map(role => <article key={role.id}>
    <strong>{role.name}</strong><span lang="en">{role.original}</span><p>{role.description}</p>
    <small>{teamLabels[role.team]} · {role.timing}{role.auto ? " · Guiado" : ""}</small>
  </article>)}</div>;
}

function WolfSettings({ draft: d, apply, state }) {
  const participants = state.players.length - Number(d.moderator && state.mode === "room");
  const wolfCount = d.wolves || Math.max(1, Math.floor(participants / 4));
  const specials = d.roles.filter(id => d.moderator || roles[id].auto);
  function quantity(id, value) {
    apply("roles", [...d.roles.filter(role => role !== id), ...Array(value).fill(id)]);
  }
  return <>
    <SelectField label="Quién dirige la partida" value={d.moderator ? "person" : "auto"} onChange={v => apply("moderator", v === "person")} options={[["auto", "Ronda dirige la partida"], ["person", "Narrador del grupo"]]}
      help={d.moderator ? "El narrador ve el reparto, dirige las acciones y registra los resultados. No juega." : "Se automatizan las acciones nocturnas, los votos y los resultados."} />
    <div className="field-grid">
      <SelectField label="Lobos comunes" value={d.wolves} onChange={v => apply("wolves", Number(v))} options={[[0, "Automático (" + wolfCount + ")"], ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => [n, String(n)])]} />
      <TimeField label="Reloj de debate" value={d.seconds} apply={apply} />
    </div>
    <Toggle label="Mostrar roles al salir" checked={d.revealDead} onChange={v => apply("revealDead", v)} />
    <Toggle label="Primera noche tranquila" help="La manada se conoce antes de su primer ataque." checked={d.firstSafe} onChange={v => apply("firstSafe", v)} />
    <fieldset className="category-field">
      <legend>Roles especiales</legend><p>Completen el reparto con aldeanos. Selección actual: {wolfCount} lobos comunes y {specials.length} roles especiales.</p>
      <div className="role-select">{deckRoles.filter(id => d.moderator || roles[id].auto).map(id => {
        const count = specials.filter(role => role === id).length;
        const limit = id === "mason" ? 3 : id === "vampire" ? 4 : id === "seer" ? 2 : 1;
        return <div key={id} className="role-select-row">
          <Toggle label={roles[id].name} help={roles[id].description} checked={Boolean(count)} onChange={v => quantity(id, v ? id === "mason" ? 2 : 1 : 0)} />
          {Boolean(count && limit > 1) && <select aria-label={"Cantidad de " + roles[id].name} value={count} onChange={e => quantity(id, Number(e.target.value))}>
            {Array.from({ length: limit - Number(id === "mason") }, (_, i) => i + 1 + Number(id === "mason")).map(n => <option key={n}>{n}</option>)}
          </select>}
        </div>;
      })}</div>
    </fieldset>
    <details className="rules"><summary><CircleHelp size={19} /> Guía de todos los roles</summary><RoleReference full /></details>
  </>;
}

function Contribution({ state, send, busy }) {
  const [value, setValue] = useState(state.ownContribution);
  const [saved, setSaved] = useState(false);
  return <details className="rules contribution">
    <summary>Aportar palabras al grupo {state.ownContribution && <span aria-label="Hay palabras guardadas">✓</span>}</summary>
    <form className="form-stack" onSubmit={async e => { e.preventDefault(); setSaved(await send({ type: "contribute", value })); }}>
      <Field label="Tus palabras" help="Son privadas. Escribe una por línea y añade una pista opcional con |.">
        <textarea value={value} maxLength={500} onChange={e => { setValue(e.target.value); setSaved(false); }} rows={3} />
      </Field>
      <Button variant="outline" disabled={busy}>Guardar mis palabras</Button>
      {saved && <p role="status">Palabras actualizadas.</p>}
    </form>
  </details>;
}

export function Lobby({ state, send, busy, error, connection }) {
  const game = games[state.game];
  const local = state.mode === "local";
  const [draft, setDraft] = useState(state.settings);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const participants = state.players.length - Number(state.game === "wolf" && draft.moderator && !local);
  const missing = Math.max(0, game.min - participants);
  const apply = (key, value) => { setStatus(""); setDraft(prev => ({ ...prev, [key]: value })); };
  async function add(event) {
    event.preventDefault();
    if (await send({ type: "add", name })) setName("");
  }
  return <main className={"container lobby " + state.game}>
    <div className="lobby-title">
      <div className="context-line">{local ? <Smartphone size={17} /> : <UsersRound size={17} />}{local ? "Un solo celular" : "Sala en línea"}</div>
      <h1>{game.name}</h1><GameMeta game={game} />
    </div>
    {connection && <p role="status" className="connection">{connection}</p>}
    <ErrorLine message={error} />
    <div className="lobby-grid">
      <section className="lobby-people">
        {!local && <Invite code={state.code} />}
        <div className="section-title"><h2>Jugadores</h2><span>{participants}/{game.max}</span></div>
        <ol className="people">
          {state.players.map((player, index) => <li key={player.id}>
            <span className={"avatar avatar-" + index % 4}>{Array.from(player.name)[0].toLocaleUpperCase("es")}</span><strong>{player.name}</strong>
            {player.id === state.hostId && <small>{state.game === "wolf" && draft.moderator ? "Narrador" : "Anfitrión"}</small>}
            {state.host && player.id !== state.hostId && <button type="button" className="icon-button people-remove" aria-label={"Quitar a " + player.name} onClick={() => send({ type: "remove", player: player.id })} disabled={busy}><UserRoundMinus size={18} /></button>}
          </li>)}
          {!state.players.length && <li className="people-empty"><UserRound size={19} /> Aún no hay jugadores.</li>}
        </ol>
        {local && <form className="add-player" onSubmit={add}>
          <input aria-label="Nombre del jugador" placeholder="Nombre del jugador" value={name} maxLength={25} onChange={e => setName(e.target.value)} required />
          <Button aria-label="Agregar jugador" icon={Plus} variant="outline" disabled={busy || !name.trim() || state.players.length >= game.max}>Agregar</Button>
        </form>}
        {!local && state.game === "impostor" && <Contribution state={state} send={send} busy={busy} />}
        <Rulebook id={state.game} />
      </section>
      <section className="lobby-settings">
        <div className="section-title"><h2>{state.host ? "Ajustes de la partida" : "Todo listo para jugar"}</h2><Settings2 size={23} aria-hidden="true" /></div>
        {!state.host ? <p>El anfitrión ajusta la partida y decide cuándo empezar. Puedes compartir el código para invitar a alguien más.</p> :
          <form className="form-stack" onSubmit={e => { e.preventDefault(); send({ type: "start", values: draft }); }}>
            {state.game === "impostor" && <ImpostorSettings draft={draft} apply={apply} />}
            {state.game === "music" && <MusicSettings draft={draft} apply={apply} online={!local} />}
            {state.game === "circle" && <CircleSettings draft={draft} apply={apply} />}
            {state.game === "wolf" && <WolfSettings draft={draft} apply={apply} state={state} />}
            <div className="start-row">
              {missing > 0 && <p>Faltan {missing} {missing === 1 ? "jugador" : "jugadores"}{state.game === "wolf" && draft.moderator ? " para completar el reparto" : " para empezar"}.</p>}
              <ErrorLine message={error} />
              <div className="actions">
                <Button icon={Play} disabled={busy || missing > 0}>{busy ? "Un momento…" : "Empezar partida"}</Button>
                {!local && <Button type="button" variant="outline" disabled={busy} onClick={async () => { if (await send({ type: "settings", values: draft })) setStatus("Ajustes guardados."); }}>Guardar ajustes</Button>}
              </div>
              <span role="status">{status}</span>
            </div>
          </form>}
      </section>
    </div>
  </main>;
}
