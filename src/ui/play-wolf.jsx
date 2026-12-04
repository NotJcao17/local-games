import { useState } from "react";
import { Check, EyeOff, Moon, Shield, Sun, Target, Vote } from "lucide-react";
import { deckRoles, roles, teamLabels } from "../data/roles.mjs";
import { Button, Field, PersonChoices, PrivateCard, Wait } from "./shared.jsx";
import { RoleReference } from "./lobby.jsx";

function Report({ report, name, empty }) {
  if (!report.length && !empty) return null;
  return <ul className="phase-report">
    {report.length ? report.map(({ id, role, source }) => <li key={id}>
      <strong>{name(id)}</strong> {source === "saved" ? "se salvó de la expulsión." : "salió de la partida."} {role && <span>{roles[role].name}</span>}
    </li>) : <li>Nadie salió en esta fase.</li>}
  </ul>;
}

function RoleCard({ card, name, children }) {
  return <div className="secret-content">
    <Moon size={44} aria-hidden="true" /><p>{teamLabels[card.role.team]}</p>
    <h2 className="big-word">{card.role.name}</h2><p>{card.role.description}</p>
    {card.allies.length > 0 && <p className="finding">Aliados · {card.allies.map(name).join(", ")}</p>}
    {card.finding && <p className="finding">{card.finding}</p>}
    {children}
  </div>;
}

function Moderator({ state, send, busy, name }) {
  const m = state.match;
  const isNight = m.stage === "w-m-night";
  const [selected, setSelected] = useState([]);
  const [note, setNote] = useState(m.notes);
  const [player, setPlayer] = useState("");
  const [role, setRole] = useState("");
  const [winner, setWinner] = useState("");
  if (!state.host) return <div className="stage-content">
    <span className="wait-symbol">{isNight ? <Moon size={30} /> : <Sun size={30} />}</span>
    <h2>{isNight ? "La aldea duerme" : "La aldea despierta"}</h2>
    <p>{isNight ? "Sigue las indicaciones del narrador." : "Hablen con el grupo y voten según indique el narrador."}</p>
    {!isNight && <Report report={m.report} name={name} empty />}
  </div>;
  const roster = state.players.filter(p => Object.hasOwn(m.roster, p.id));
  const timings = [["primera noche", "Primera noche"], ["noche", "Cada noche"], ["una noche", "Poder de un uso"], ["tercera noche", "Tercera noche"]];
  return <div className="moderator">
    <h2>{isNight ? "Dirige la noche" : "Dirige el día"}</h2>
    <p>{isNight ? "Activa los roles en privado y marca quién sale. Guarda los vínculos, marcas y poderes en tus notas." : "Guía el debate y la votación. Marca las expulsiones y aplica los efectos de los roles."}</p>
    {isNight && m.night === 1 && state.settings.firstSafe && <p className="finding">Primera noche tranquila. Presenta a la manada sin ataque.</p>}
    {!isNight && <Report report={m.report} name={name} empty />}
    <details open className="rules"><summary>Reparto privado del narrador</summary>
      <ul className="roster">{roster.map(p => <li key={p.id}><span>{p.name}{!m.alive.includes(p.id) ? " · fuera" : ""}</span><strong>{roles[m.roster[p.id]].name}</strong></li>)}</ul>
    </details>
    {isNight && <details className="rules"><summary>Guía para llamar a los roles</summary>
      <div className="role-reference">{timings.filter(([key]) => key !== "primera noche" || m.night === 1).filter(([key]) => key !== "tercera noche" || m.night === 3).map(([key, title]) => <section key={key}>
        <h3>{title}</h3>{[...new Set(roster.filter(p => m.alive.includes(p.id)).map(p => m.roster[p.id]))].map(id => roles[id]).filter(info => info.timing === key).map(info => <article key={info.id}><strong>{info.name}</strong><p>{info.description}</p></article>)}
      </section>)}</div>
    </details>}
    <details className="rules"><summary>Notas y cambios de rol</summary>
      <div className="form-stack">
        <Field label="Notas privadas"><textarea value={note ?? ""} onChange={e => setNote(e.target.value)} maxLength={3000} rows={4} /></Field>
        <Button variant="outline" onClick={() => send({ type: "notes", value: note })} disabled={busy || note === m.notes}>Guardar notas</Button>
        <div className="field-grid">
          <Field label="Jugador"><select value={player} onChange={e => setPlayer(e.target.value)}><option value="">Elige…</option>{roster.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Nuevo rol"><select value={role} onChange={e => setRole(e.target.value)}><option value="">Elige…</option>{["villager", "wolf", ...deckRoles].map(id => <option value={id} key={id}>{roles[id].name}</option>)}</select></Field>
        </div>
        <Button variant="outline" onClick={() => send({ type: "assign", player, role })} disabled={busy || !player || !role}>Actualizar rol</Button>
      </div>
    </details>
    <details className="rules"><summary>Guía de todos los roles</summary><RoleReference full /></details>
    <h3>{isNight ? "Bajas de la noche" : "Bajas del día"}</h3>
    <PersonChoices enabled={!busy} selected={selected} players={state.players.filter(p => m.alive.includes(p.id))} onChoice={id => setSelected(selected.includes(id) ? selected.filter(p => p !== id) : [...selected, id])} />
    <Button icon={isNight ? Sun : Moon} disabled={busy} onClick={async () => {
      if (note !== m.notes && !await send({ type: "notes", value: note })) return;
      send({ type: "moderate", targets: selected });
    }}>{isNight ? "Anunciar el amanecer" : "Cerrar el día"}</Button>
    <div className="moderator-finish">
      <Field label="Resultado final"><select value={winner} onChange={e => setWinner(e.target.value)}><option value="">Elige un resultado…</option><option value="village">Gana la aldea</option><option value="pack">Gana la manada</option><option value="tanner">Gana la Curtidora</option><option value="solo">Gana un objetivo especial</option><option value="draw">Sin ganador</option></select></Field>
      <Button type="button" variant="outline" disabled={!winner || busy} onClick={() => send({ type: "win", winner })}>Terminar partida</Button>
    </div>
  </div>;
}

const actionText = { wolf: "Elige a quién atacar", seer: "Elige a quién investigar", aura: "Elige un aura", guard: "Elige a quién proteger", sorcerer: "Elige a quién buscar" };

export function Wolf({ state, send, busy, expired, next, reset, name }) {
  const m = state.match;
  const local = state.mode === "local";
  const [target, setTarget] = useState("");
  const waiting = (text, allowClose) => <><Wait text={text}>Esperando al grupo</Wait>
    {allowClose && expired && state.host && <div className="stage-tools"><Button disabled={busy} onClick={() => send({ type: "close" })}>Cerrar fase</Button></div>}</>;
  switch (m.stage) {
    case "w-reveal":
      if (!m.card || expired) return waiting("Cada persona debe destapar y guardar su rol.", true);
      return <PrivateCard name={local ? name(m.handoff) : null} label="Tu rol es privado">
        <RoleCard card={m.card} name={name}><Button icon={EyeOff} disabled={busy} onClick={() => send({ type: "ack" })}>{local ? "Ocultar y pasar" : "Ya vi mi rol"}</Button></RoleCard>
      </PrivateCard>;
    case "w-dusk":
    case "w-day": {
      const dark = m.stage === "w-dusk";
      return <div className="stage-content">
        <span className="wait-symbol">{dark ? <Moon size={30} /> : <Sun size={30} />}</span>
        <h2>{dark ? "Cae la noche" : "Amanece en la aldea"}</h2>
        <p>{dark ? m.night === 1 && state.settings.firstSafe ? "La primera noche la manada se conoce. El primer ataque llegará después." : "Cada jugador pasa por su turno privado." : "Hablen de lo que pasó y decidan a quién quieren expulsar."}</p>
        <Report report={m.report} name={name} empty={!dark} />
        {state.host && <Button icon={dark ? Moon : Vote} disabled={busy} onClick={next}>{dark ? "Comenzar la noche" : "Abrir votación"}</Button>}
      </div>;
    }
    case "w-night":
      if (!m.card || expired) return waiting("Las acciones son privadas. Pronto amanece.", true);
      return <PrivateCard name={local ? name(m.handoff) : null} label="Turno nocturno">
        <RoleCard card={m.card} name={name}>
          {m.nightFinding ? <p className="finding" role="status">{m.nightFinding}</p> : m.targets.length > 0 && <>
            <h3>{actionText[m.card.role.id]}</h3>
            <PersonChoices enabled={!busy} selected={[target]} players={state.players.filter(p => m.targets.includes(p.id))} onChoice={setTarget} passText="No actuar" />
          </>}
          <Button icon={Shield} disabled={busy || m.targets.length > 0 && !target && !m.nightFinding} onClick={() => {
            const inspect = ["seer", "aura", "sorcerer"].includes(m.card.role.id);
            send({ type: inspect && !m.nightFinding && target && target !== "-" ? "inspect" : "night", target: m.nightTarget || target || "-" });
          }}>{m.nightFinding || !m.targets.length ? local ? "Ocultar y pasar" : "Terminar turno" : "Confirmar acción"}</Button>
        </RoleCard>
      </PrivateCard>;
    case "w-vote": {
      if (!m.canAct || expired) return waiting(m.alive.includes(state.you) ? "El resultado aparecerá cuando cierre la votación." : "Los jugadores activos están votando.", true);
      const vote = <div className="stage-content"><h2>{m.runoff ? "Desempate de la aldea" : "Votación de la aldea"}</h2><p>Elige a quién expulsar o abstente.</p>
        <PersonChoices enabled={!busy} selected={[target]} players={state.players.filter(p => m.suspects.includes(p.id) && p.id !== state.you)} onChoice={setTarget} passText="Abstenerme" />
        <Button icon={Vote} disabled={!target || busy} onClick={() => send({ type: "vote", target })}>Confirmar voto</Button>
      </div>;
      return local ? <PrivateCard name={name(m.handoff)} label="Voto secreto">{vote}</PrivateCard> : vote;
    }
    case "w-hunt": {
      if (!m.canAct || expired) return waiting(name(m.hunter) + " decide si se lleva a alguien.", true);
      const hunt = <div className="stage-content"><span className="wait-symbol"><Target size={29} /></span><h2>Última acción</h2><p>Como Cazadora, puedes elegir a alguien para que también salga.</p>
        <PersonChoices enabled={!busy} selected={[target]} players={state.players.filter(p => m.alive.includes(p.id))} onChoice={setTarget} passText="No actuar" />
        <Button icon={Check} disabled={!target || busy} onClick={() => send({ type: "hunt", target })}>Confirmar acción</Button>
      </div>;
      return local ? <PrivateCard name={name(m.handoff)} label="Última acción">{hunt}</PrivateCard> : hunt;
    }
    case "w-m-night":
    case "w-m-day": return <Moderator state={state} name={name} send={send} busy={busy} />;
    case "w-end":
      return <div className="stage-content"><span className="wait-symbol"><Moon size={29} /></span><h2>{m.winner}</h2>
        <p>Estos eran los roles al terminar la partida.</p>
        <ul className="roster">{state.players.filter(p => m.roster[p.id]).map(p => <li key={p.id}><span>{p.name}{m.alive.includes(p.id) ? " · sigue en pie" : ""}</span><strong>{roles[m.roster[p.id]].name}</strong></li>)}</ul>
        {state.host && <Button disabled={busy} onClick={reset}>Volver a los ajustes</Button>}
      </div>;
    default: return null;
  }
}
