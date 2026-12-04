import { useState } from "react";
import { Check, Eye, EyeOff, Flag, MessageCircle, ScanFace, Vote } from "lucide-react";
import { Button, Field, PersonChoices, PrivateCard, Scoreboard, Wait } from "./shared.jsx";

function TableVote({ state, send, busy }) {
  const m = state.match;
  const [tied, setTied] = useState(false);
  const [leaders, setLeaders] = useState([]);

  function select(id) {
    if (!tied) setLeaders([id]);
    else setLeaders(current => current.includes(id) ? current.filter(player => player !== id) : [...current, id]);
  }

  return <div className="stage-content">
    <span className="wait-symbol"><Vote size={28} aria-hidden="true" /></span>
    <h2>{m.runoff ? "Desempate en la mesa" : "¿A quién señalan?"}</h2>
    <p>{m.runoff ? "Al contar tres, señalen a una de las personas empatadas." : "Al contar tres, quienes siguen en juego señalan a quien creen que es impostor."}</p>
    <p>{tied ? "Marca a todas las personas que empataron con más señalamientos." : "Registra a quien recibió más señalamientos."}</p>
    <PersonChoices enabled={!busy} selected={leaders} players={state.players.filter(p => m.suspects.includes(p.id))} onChoice={select} />
    <div className="actions center">
      <Button icon={Check} disabled={busy || leaders.length < (tied ? 2 : 1)} onClick={() => send({ type: "record-vote", leaders })}>{tied ? "Registrar empate" : "Confirmar señalado"}</Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => { setTied(!tied); setLeaders([]); }}>{tied ? "Cancelar empate" : "Hubo empate"}</Button>
    </div>
    {!tied && <Button type="button" variant="text" disabled={busy} onClick={() => send({ type: "record-vote", leaders: [] })}>Nadie fue señalado</Button>}
  </div>;
}

function TableGuess({ state, send, busy }) {
  const m = state.match;
  const [revealed, setRevealed] = useState(false);
  const [winner, setWinner] = useState(m.found.length === 1 ? m.found[0] : "");
  return <div className="stage-content">
    <span className="wait-symbol"><Flag size={27} aria-hidden="true" /></span>
    <h2>Último intento</h2><p>Escuchen un intento en voz alta por cada impostor descubierto. Si alguien acierta, ganan los impostores.</p>
    <Button type="button" variant={revealed ? "outline" : "primary"} icon={revealed ? EyeOff : Eye} onClick={() => setRevealed(!revealed)}>{revealed ? "Ocultar palabra" : "Ver palabra para comprobar"}</Button>
    {revealed && <>
      <div className="result-word"><span>Palabra secreta</span><strong>{m.verificationWord}</strong></div>
      {m.found.length > 1 && <PersonChoices enabled={!busy} selected={[winner]} players={state.players.filter(p => m.found.includes(p.id))} onChoice={setWinner} />}
      <div className="actions center">
        <Button disabled={busy || !winner} onClick={() => send({ type: "record-guess", winner })}>Registrar acierto</Button>
        <Button variant="outline" disabled={busy} onClick={() => send({ type: "record-guess", winner: null })}>Nadie acertó</Button>
      </div>
    </>}
  </div>;
}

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
        {state.host && <div className="actions center"><Button icon={Vote} onClick={next} disabled={busy}>{m.lap < state.settings.laps && !m.found.length ? "Siguiente vuelta" : local ? "Pasar al señalamiento" : "Empezar votación"}</Button>
          {m.lap < state.settings.laps && !m.found.length && <Button variant="outline" disabled={busy} onClick={() => send({ type: "vote-now" })}>{local ? "Señalar ahora" : "Votar ahora"}</Button>}
        </div>}
      </div>;
    case "i-vote": {
      if (local) return <TableVote state={state} send={send} busy={busy} />;
      if (!m.canAct || expired) return waiting(m.runoff ? "Solo se puede votar por las personas empatadas." : "Los votos se cuentan cuando todo el grupo responde.", true);
      const voter = <div className="stage-content"><h2>{m.runoff ? "Desempate" : "¿Quién finge?"}</h2><p>Elige a una persona. Cada voto se mantiene en secreto hasta el resultado.</p>
        <PersonChoices enabled={!busy} selected={[target]} players={state.players.filter(p => m.suspects.includes(p.id) && p.id !== state.you)} onChoice={setTarget} passText="Abstenerme" />
        <Button icon={Vote} disabled={!target || busy} onClick={() => send({ type: "vote", target })}>Confirmar voto</Button>
      </div>;
      return voter;
    }
    case "i-guess": {
      if (local) return <TableGuess state={state} send={send} busy={busy} />;
      if (!m.canAct || expired) return waiting("Los impostores descubiertos tienen un intento por persona.", true);
      const form = <div className="stage-content"><span className="wait-symbol"><Flag size={27} /></span><h2>Último intento</h2><p>Adivina la palabra y la victoria será de los impostores.</p>
        <form className="form-stack stage-form" onSubmit={e => { e.preventDefault(); send({ type: "guess", value: guess }); }}>
          <Field label="¿Cuál era la palabra?"><input value={guess} maxLength={60} onChange={e => setGuess(e.target.value)} autoComplete="off" /></Field>
          <div className="actions"><Button disabled={busy || !guess.trim()}>Enviar intento</Button><Button type="button" variant="outline" disabled={busy} onClick={() => send({ type: "guess", value: "" })}>Pasar</Button></div>
        </form>
      </div>;
      return form;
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
