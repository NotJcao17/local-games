import { useEffect, useRef, useState } from "react";
import { Check, Disc3, Eye, EyeOff, Headphones, Music2, Pause, Play, RotateCcw, Volume2 } from "lucide-react";
import { Button, ErrorLine, Field, Scoreboard, Wait } from "./shared.jsx";
import { browserPreview, clearBrowserPreview } from "./deezer.mjs";

function AudioClip({ src, trackId, seconds }) {
  const audio = useRef(null);
  const request = useRef(null);
  const direct = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const player = audio.current;
    return () => {
      request.current?.abort();
      player?.pause();
    };
  }, []);

  async function toggle() {
    const player = audio.current;
    if (playing) return player.pause();
    if (request.current) return;
    if (failed && !direct.current) player.load();
    if (player.currentTime >= seconds - 0.1 || player.ended) player.currentTime = 0;
    const controller = new AbortController();
    request.current = controller;
    setFailed(false);
    setReady(false);
    setLoading(true);
    try {
      try { await player.play(); }
      catch (error) {
        if (controller.signal.aborted) return;
        if (error.name === "NotAllowedError") { setReady(true); return; }
        if (direct.current) clearBrowserPreview(trackId);
        const preview = await browserPreview(trackId, controller.signal);
        if (controller.signal.aborted) return;
        if (!preview) { setFailed(true); return; }
        direct.current = true;
        player.src = preview;
        try { await player.play(); }
        catch (nextError) {
          if (controller.signal.aborted) return;
          if (nextError.name === "NotAllowedError") setReady(true);
          else setFailed(true);
        }
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return <div className="audio-box">
    <audio ref={audio} src={src} preload="none" playsInline
      onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
      onError={() => { if (!request.current) setFailed(true); setPlaying(false); }}
      onTimeUpdate={event => {
        const player = event.currentTarget;
        const time = player.currentTime;
        setElapsed(Math.min(seconds, time));
        if (time >= seconds) player.pause();
      }} />
    <Button type="button" variant="outline" icon={failed ? RotateCcw : playing ? Pause : Play} onClick={toggle} disabled={loading}>{loading ? "Cargando audio…" : failed ? "Reintentar audio" : playing ? "Pausar fragmento" : "Reproducir fragmento"}</Button>
    <div className="audio-meter"><progress value={elapsed} max={seconds} aria-label="Avance del fragmento" /><span>{Math.floor(elapsed)} / {seconds} s</span></div>
    {ready && <p role="status">El fragmento está listo. Toca reproducir para escucharlo.</p>}
    {failed && <ErrorLine message="No se pudo reproducir el fragmento. Reintenta o pide al anfitrión que cambie de canción." />}
  </div>;
}

const roundCriterion = {
  both: "El punto es para quien diga primero el título y el artista.",
  title: "El punto es para quien diga primero el título.",
  either: "El punto es para quien diga primero el título o el artista.",
};

function AwardControl({ state, send, busy, correction = false, onSave }) {
  const previous = state.match.result?.awardedTo;
  const initial = correction ? previous ?? "none" : "";
  const [winner, setWinner] = useState(initial);
  return <form className="form-stack stage-form" onSubmit={async e => {
    e.preventDefault();
    if (await send({ type: "award-track", player: winner === "none" ? null : winner })) onSave?.();
  }}>
    <Field label="Quién acertó"><select value={winner} onChange={e => setWinner(e.target.value)} required>
      <option value="" disabled>Elige a un jugador</option>
      {state.players.filter(p => state.match.people.includes(p.id)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      <option value="none">Nadie acertó</option>
    </select></Field>
    <Button icon={Check} disabled={busy || !winner || correction && winner === initial}>
      {correction ? "Guardar corrección" : winner === "none" ? "Cerrar sin punto" : "Otorgar 1 punto"}
    </Button>
  </form>;
}

function DjRound({ state, send, busy }) {
  const m = state.match;
  const [revealed, setRevealed] = useState(false);
  const song = m.djTrack;
  return <div className="stage-content">
    <h2>Adivinen en voz alta</h2>
    <p>{roundCriterion[state.settings.oralAnswer] ?? roundCriterion.both}</p>
    <AudioClip src={m.audio} trackId={m.deezerId} seconds={state.settings.clip} />
    <Button type="button" variant={revealed ? "outline" : "primary"} icon={revealed ? EyeOff : Eye} disabled={busy} onClick={() => setRevealed(!revealed)}>
      {revealed ? "Ocultar respuesta" : "Ver respuesta · solo DJ"}
    </Button>
    {revealed && <>
      <div className="result-word"><strong>{song.title}</strong><span>{song.artist}{song.year ? " · " + song.year : ""}</span></div>
      <AwardControl state={state} send={send} busy={busy} />
    </>}
    {m.canSkip && <Button type="button" variant="text" disabled={busy} onClick={() => send({ type: "skip-track" })}>Cambiar fragmento</Button>}
  </div>;
}

export function Music({ state, send, busy, expired, next, reset, name }) {
  const m = state.match;
  const local = state.mode === "local";
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [adjust, setAdjust] = useState(false);
  if (m.stage === "m-ready") return <div className="stage-content">
    <span className="wait-symbol vinyl-symbol"><Disc3 size={33} /></span>
    <h2>Todo listo para escuchar</h2><p>{local ? "El DJ reproduce el fragmento y el grupo contesta en voz alta." : "Ten a mano tus audífonos o activa el volumen de tu dispositivo."}</p>
    {state.host && <Button icon={Headphones} disabled={busy} onClick={next}>Abrir la ronda</Button>}
  </div>;
  if (m.stage === "m-answer") {
    if (local) return <DjRound state={state} send={send} busy={busy} />;
    const form = <div className="stage-content">
      <h2>¿Qué canción suena?</h2><p>Un punto por el título y otro por el artista.</p>
      <form className="form-stack stage-form" onSubmit={e => { e.preventDefault(); send({ type: "song", title, artist }); }}>
        {m.choices ? <>
          <Field label="Título"><select value={title} onChange={e => setTitle(e.target.value)}><option value="">Sin respuesta</option>{m.choices.titles.map(t => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Artista"><select value={artist} onChange={e => setArtist(e.target.value)}><option value="">Sin respuesta</option>{m.choices.artists.map(t => <option key={t}>{t}</option>)}</select></Field>
        </> : <>
          <Field label="Título"><input value={title} onChange={e => setTitle(e.target.value)} maxLength={100} autoComplete="off" /></Field>
          <Field label="Artista"><input value={artist} onChange={e => setArtist(e.target.value)} maxLength={100} autoComplete="off" /></Field>
        </>}
        <div className="actions"><Button icon={Check} disabled={busy || !(title.trim() || artist.trim())}>Enviar respuesta</Button><Button type="button" variant="outline" disabled={busy} onClick={() => send({ type: "song", title: "", artist: "" })}>Pasar</Button></div>
      </form>
    </div>;
    return <>
      {!expired && m.canAct && <AudioClip src={m.audio} trackId={m.deezerId} seconds={state.settings.clip} />}
      {!m.canAct || expired ? <Wait text={expired ? "Se acabó el tiempo para responder." : "Las respuestas aparecerán cuando cierre la ronda."}>{expired ? "Tiempo agotado" : "Respuesta guardada"}</Wait> : form}
      {state.host && <div className="stage-tools">
        {(m.canSkip || expired) && <Button variant="text" type="button" onClick={() => send({ type: "skip-track" })} disabled={busy}>Cambiar canción</Button>}
        {expired && <Button onClick={() => send({ type: "close" })} disabled={busy}>Ver respuestas</Button>}
      </div>}
    </>;
  }
  const over = m.stage === "m-end";
  const manual = Object.hasOwn(m.result, "awardedTo");
  return <div className="stage-content">
    <span className="wait-symbol"><Music2 size={30} /></span>
    <h2>{over ? "Marcador final" : m.result.title}</h2>
    {over ? <p>{state.settings.rounds} canciones completadas.</p> : <p className="result-artist">{m.result.artist}{m.result.year ? " · " + m.result.year : ""}</p>}
    {!over && manual && <p className="finding">{m.result.awardedTo ? name(m.result.awardedTo) + " ganó 1 punto." : "Esta ronda quedó sin punto."}</p>}
    {!over && manual && adjust && <AwardControl state={state} send={send} busy={busy} correction onSave={() => setAdjust(false)} />}
    {!over && !manual && <div className="answers-table">
      {Object.entries(m.result.guesses).map(([id, response]) => <div className="answer-row" key={id}><strong>{name(id)}</strong>
        <span><span className={response.correctTitle ? "answer-correct" : ""}>{response.title || "Sin título"}</span><span className={response.correctArtist ? "answer-correct" : ""}>{response.artist || "Sin artista"}</span></span>
        <strong>+{response.points}</strong>
        {adjust && state.host && <div className="actions"><Button variant="outline" disabled={busy} onClick={() => send({ type: "adjust", player: id, field: "title" })}>{response.correctTitle ? "Quitar punto de título" : "Aceptar título"}</Button><Button variant="outline" disabled={busy} onClick={() => send({ type: "adjust", player: id, field: "artist" })}>{response.correctArtist ? "Quitar punto de artista" : "Aceptar artista"}</Button></div>}
      </div>)}
    </div>}
    <Scoreboard players={state.players} scores={m.scores} title={over ? "Clasificación" : "Marcador"} />
    {state.host && <div className="actions center">
      <Button disabled={busy} icon={over ? RotateCcw : Volume2} onClick={over ? reset : next}>{over ? "Volver a los ajustes" : m.round >= state.settings.rounds ? "Ver marcador final" : "Siguiente canción"}</Button>
      {!over && (manual || state.settings.musicMode === "free") && <Button variant="outline" onClick={() => setAdjust(!adjust)}>{adjust ? "Cerrar corrección" : manual ? "Corregir punto" : "Revisar puntuación"}</Button>}
    </div>}
    {!over && <a className="provider-link" href={"https://www.deezer.com/search/" + encodeURIComponent(m.result.artist + " " + m.result.title)} target="_blank" rel="noreferrer">Escuchar en Deezer</a>}
  </div>;
}
