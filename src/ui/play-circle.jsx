import { useState } from "react";
import { Check, Circle, Heart, Lightbulb, MessageCircle, X } from "lucide-react";
import { Button, Field, Handoff, Wait } from "./shared.jsx";

function Ring({ ring }) {
  const asSequence = ring.length > 8;
  return <ol className={"board-ring" + (asSequence ? " sequence" : "")} aria-label="Palabras del círculo, en orden">
    {ring.map((word, index) => {
      const angle = (index / ring.length) * Math.PI * 2 - Math.PI / 2;
      return <li key={word.position} style={{ "--x": (50 + 37 * Math.cos(angle)) + "%", "--y": (50 + 36 * Math.sin(angle)) + "%" }}>
        <span>{word.position === 0 ? "0/100" : word.position}</span><strong>{word.word}</strong>
      </li>;
    })}
  </ol>;
}

export function CircleGame({ state, send, busy, expired, next, reset, name }) {
  const m = state.match;
  const [value, setValue] = useState("");
  const [gap, setGap] = useState(null);
  const local = state.mode === "local";
  const guess = m.stage === "c-place" || m.stage === "c-tie";
  const canChoose = (local || m.stage === "c-tie" ? state.host : m.canAct) && !expired;
  const outcome = m.stage === "c-result" || m.stage === "c-end";
  const nextText = m.count === state.settings.goal || !m.lives ? "Ver resultado final" : "Ahora le toca a otra persona";
  return <>
    <div className="circle-progress"><span><Heart size={19} aria-hidden="true" /> {m.lives} {m.lives === 1 ? "vida" : "vidas"}</span><span><Circle size={18} aria-hidden="true" /> {m.count} de {state.settings.goal} aciertos</span></div>
    <Ring ring={m.ring} />
    {m.stage === "c-handoff" && (m.canAct ?
      (local ? <Handoff name={name(m.giver)}><Button icon={Lightbulb} onClick={() => send({ type: "ack" })} disabled={busy}>Ver mi posición</Button></Handoff>
        : <div className="stage-content"><h2>Te toca dar una pista</h2><p>Encuentra una palabra que conecte las dos vecinas.</p><Button icon={Lightbulb} disabled={busy} onClick={() => send({ type: "ack" })}>Ver mi posición</Button></div>) :
      <Wait text="Solo esa persona verá dónde debe colocar su palabra.">{name(m.giver)} da la pista</Wait>)}
    {m.stage === "c-clue" && (!m.secret || expired ? <Wait text={expired ? "La persona anfitriona puede cerrar el turno." : "La pista aparecerá cuando la envíe."}>{expired ? "Tiempo agotado" : name(m.giver) + " está pensando"}</Wait> :
      <div className="stage-content"><p>Tu posición secreta · <strong>{m.secret.number}</strong></p><h2>{m.secret.left} <span className="clue-plus">+</span> {m.secret.right}</h2><p>Escribe una palabra que conecte las dos vecinas.</p>
        <form className="form-stack stage-form" onSubmit={e => { e.preventDefault(); send({ type: "clue", value }); }}>
          <Field label="Tu pista"><input value={value} onChange={e => setValue(e.target.value)} maxLength={26} required autoComplete="off" /></Field>
          <Button icon={MessageCircle} disabled={busy || !value.trim()}>Compartir pista</Button>
        </form>
      </div>)}
    {guess && <div className="stage-content"><p>Pista de {name(m.giver)}</p><h2 className="big-word">{m.clue}</h2>
      {canChoose ? <>
        <p>{m.tie ? "Hay empate. Elijan juntos entre estos huecos." : "¿Entre qué dos palabras va la pista?"}</p>
        <div className="choices gap-choices">{m.ring.map((entry, index) => (!m.tie || m.tie.includes(index)) && <button type="button" key={entry.position} className={"choice" + (index === gap ? " chosen" : "")} aria-pressed={index === gap} disabled={busy} onClick={() => setGap(index)}>
          <span>{entry.word}</span><span className="clue-plus" aria-hidden="true">+</span><span>{m.ring[(index + 1) % m.ring.length].word}</span>{index === gap && <Check size={17} aria-hidden="true" />}
        </button>)}</div>
        <Button icon={Check} disabled={gap === null || busy} onClick={() => send({ type: "place", gap })}>Confirmar hueco</Button>
      </> : <p>{expired ? "Tiempo agotado." : m.stage === "c-tie" ? "El anfitrión resolverá el empate." : m.giver === state.you ? "El resto del grupo está buscando el hueco." : "Tu voto se guardó."}</p>}
    </div>}
    {expired && state.host && ["c-clue", "c-place"].includes(m.stage) && <div className="stage-tools"><Button disabled={busy} onClick={() => send({ type: "close" })}>Cerrar turno</Button></div>}
    {outcome && <div className="stage-content">
      <span className="wait-symbol">{m.result.right ? <Check size={29} /> : <X size={29} />}</span>
      <h2>{m.stage === "c-end" ? m.lives ? "¡Cerraron el círculo!" : "Se acabaron las vidas" : m.result.right ? "¡Ahí encaja!" : "Por ahí no iba"}</h2>
      <p>{m.clue || "La pista no llegó a tiempo."} {m.clue && "iba entre " + m.result.leftWord + " y " + m.result.rightWord + "."}</p>
      {state.host && <Button disabled={busy} onClick={m.stage === "c-end" ? reset : next}>{m.stage === "c-end" ? "Volver a los ajustes" : nextText}</Button>}
    </div>}
  </>;
}
