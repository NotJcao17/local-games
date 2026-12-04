import { useState } from "react";
import { Check, Eye, EyeOff, Flag, MessageCircle, ScanFace, Vote } from "lucide-react";
import { Button, Field, PersonChoices, PrivateCard, Scoreboard, Wait } from "./shared.jsx";

export function Impostor({ state, send, busy, expired, next, reset, name }) {
  const m = state.match;
  const [target, setTarget] = useState("");
  const [guess, setGuess] = useState("");
  const local = state.mode === "local";
  const waiting = (text, canClose) => <>
    <Wait text={text}>{m.pending} {m.pending === 1 ? "persona pendiente" : "personas pendientes"}</Wait>
    {canClose && state.host && expired && <Button disabled={busy} onClick={() => send({ type: "close" })}>Cerrar la fase</Button>}
  </>;

  switch (m.stage) {
    case "i-reveal":
      if (!m.card || expired) return waiting("Cada persona debe destapar y guardar su tarjeta.", true);
      return <PrivateCard name={local ? name(m.handoff) : null}>
        <div className="secret-content">
          {m.card.isImpostor ? <ScanFace size={48} aria-hidden="true" /> : <Eye size={48} aria-hidden="true" />}
          <p>{m.card.isImpostor ? "Tu rol secreto" : "Tu palabra secreta"}</p>
          <h2 className="big-word">{m.card.isImpostor ? "Impostor" : m.card.word}</h2>
          <p>{m.card.hint ? (m.card.isImpostor ? "Tu pista · " : "") + m.card.hint : "Escucha al grupo y da una pista que parezca encajar."}</p>
          <Button icon={EyeOff} disabled={busy} onClick={() => send({ type: "ack" })}>{local ? "Ocultar y pasar" : "Ya vi mi tarjeta"}</Button>
        </div>
      </PrivateCard>;
    case "i-discuss":
      return <div className="stage-content">
        <span className="wait-symbol"><MessageCircle size={28} /></span>
        <h2>{m.found.length ? "Queda alguien por descubrir" : "Da una pista"}</h2>
        <p>{m.found.length ? name(m.found.at(-1)) + " era impostor. Den otra vuelta de pistas con quienes siguen en juego." : "Una pista en voz alta por persona, sin decir la palabra secreta."}</p>
        <ol className="speaker-order" aria-label="Orden de las pistas">{m.order.filter(id => !m.found.includes(id)).map(id => <li key={id}>{name(id)}</li>)}</ol>
        {state.settings.laps > 1 && !m.found.length && <p>Vuelta {m.lap} de {state.settings.laps}</p>}
        {state.host && <div className="actions center"><Button icon={Vote} onClick={next} disabled={busy}>{m.lap < state.settings.laps && !m.found.length ? "Siguiente vuelta" : "Empezar votación"}</Button>
          {m.lap < state.settings.laps && !m.found.length && <Button variant="outline" disabled={busy} onClick={() => send({ type: "vote-now" })}>Votar ahora</Button>}
        </div>}
      </div>;
    case "i-vote": {
      if (!m.canAct || expired) return waiting(m.runoff ? "Solo se puede votar por las personas empatadas." : "Los votos se cuentan cuando todo el grupo responde.", true);
      const voter = <div className="stage-content"><h2>{m.runoff ? "Desempate" : "¿Quién finge?"}</h2><p>Elige a una persona. Cada voto se mantiene en secreto hasta el resultado.</p>
        <PersonChoices enabled={!busy} selected={[target]} players={state.players.filter(p => m.suspects.includes(p.id) && p.id !== state.you)} onChoice={setTarget} passText="Abstenerme" />
        <Button icon={Vote} disabled={!target || busy} onClick={() => send({ type: "vote", target })}>Confirmar voto</Button>
      </div>;
      return local ? <PrivateCard name={name(m.handoff)} label="Voto secreto">{voter}</PrivateCard> : voter;
    }
    case "i-guess": {
      if (!m.canAct || expired) return waiting("Los impostores descubiertos tienen un intento por persona.", true);
      const form = <div className="stage-content"><span className="wait-symbol"><Flag size={27} /></span><h2>Último intento</h2><p>Adivina la palabra y la victoria será de los impostores.</p>
        <form className="form-stack stage-form" onSubmit={e => { e.preventDefault(); send({ type: "guess", value: guess }); }}>
          <Field label="¿Cuál era la palabra?"><input value={guess} maxLength={60} onChange={e => setGuess(e.target.value)} autoComplete="off" /></Field>
          <div className="actions"><Button disabled={busy || !guess.trim()}>Enviar intento</Button><Button type="button" variant="outline" disabled={busy} onClick={() => send({ type: "guess", value: "" })}>Pasar</Button></div>
        </form>
      </div>;
      return local ? <PrivateCard name={name(m.handoff)} label="Último intento">{form}</PrivateCard> : form;
    }
    case "i-result":
    case "i-end": {
      const over = m.stage === "i-end";
      return <div className="stage-content">
        <span className="wait-symbol"><Check size={30} /></span>
        <h2>{over ? "Partida terminada" : m.result.winner === "group" ? "El grupo gana" : "Ganan los impostores"}</h2>
        <p>{m.result.reason}</p>
        <div className="result-word"><span>La palabra era</span><strong>{m.answer}</strong><span>{m.impostors.length === 1 ? "Impostor" : "Impostores"} · {m.impostors.map(name).join(", ")}</span></div>
        <Scoreboard players={state.players} scores={m.scores} title={over ? "Marcador final" : "Marcador"} />
        {state.host && <Button disabled={busy} onClick={over ? reset : next}>{over ? "Volver a los ajustes" : m.round >= state.settings.rounds ? "Ver marcador final" : "Siguiente ronda"}</Button>}
      </div>;
    }
    default: return null;
  }
}
