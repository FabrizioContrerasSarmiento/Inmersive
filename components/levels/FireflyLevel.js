"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChapterScene from "@/components/ChapterScene";
import InteractiveParticles from "@/components/InteractiveParticles";
import LevelFrame, { LevelCompletion } from "@/components/levels/LevelFrame";
import SwampGlyph from "@/components/levels/SwampGlyph";
import { useNarrative } from "@/components/NarrativeRuntime";
import { useNarrator } from "@/components/NarratorManager";
import useLevelSession from "@/hooks/useLevelSession";
import { createFireflyPuzzle } from "@/lib/fireflyPuzzle";

const stageNames = ["Las marcas del agua", "Lo que murmuran las raíces", "La última vigilia"];
const noop = () => {};

function FireflyField({ puzzle, state, onChoose }) {
  const field = useRef(null);
  const pointer = useRef({ x: .5, y: .5, active: false });
  const [revealed, setRevealed] = useState([]);
  const [note, setNote] = useState("");
  const found = puzzle.order.slice(0, state.marks).map((symbol) => symbol.id);
  const reveal = useCallback((id) => setRevealed((current) => current.includes(id) ? current : [...current, id]), []);
  function lightAt(x, y) {
    pointer.current = { x, y, active: true };
    field.current?.style.setProperty("--lamp-x", `${x * 100}%`);
    field.current?.style.setProperty("--lamp-y", `${y * 100}%`);
  }
  function move(event) {
    const bounds = field.current.getBoundingClientRect();
    lightAt((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
  }
  function focus(target) { lightAt(target.x, target.y); }
  function choose(id) {
    if (!revealed.includes(id)) { setNote("Sostené la linterna un instante; después elegí la marca revelada."); return; }
    setNote(""); onChoose(id);
  }
  function key(event, index) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
    if (!step) return;
    event.preventDefault();
    const buttons = [...field.current.querySelectorAll(".swamp-mark")];
    let next = index;
    for (let i = 0; i < buttons.length; i++) {
      next = (next + step + buttons.length) % buttons.length;
      if (!buttons[next].disabled) { buttons[next].focus(); break; }
    }
  }
  // DOM and keyboard order follow the physical locations, not the solution.
  const targets = [...puzzle.targets].sort((a, b) => a.y - b.y || a.x - b.x);
  return <div ref={field} className="firefly-field" role="group" aria-label="Raíces con marcas ocultas. Tab o flechas para explorar; Enter para elegir." onPointerMove={move} onPointerDown={move} onPointerLeave={() => { pointer.current.active = false; }} onPointerCancel={() => { pointer.current.active = false; }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) pointer.current.active = false; }}>
    {targets.map((target, index) => <button key={target.id} className="swamp-mark" style={{ left: `${target.x * 100}%`, top: `${target.y * 100}%`, "--mark-tilt": `${target.tilt}deg` }} data-revealed={revealed.includes(target.id)} data-found={found.includes(target.id)} data-symbol={target.id} data-cursor="ILUMINAR" aria-label={found.includes(target.id) ? `${target.name}, encontrada` : revealed.includes(target.id) ? `Elegir ${target.name}` : `Iluminar marca ${index + 1}`} disabled={found.includes(target.id)} onFocus={() => focus(target)} onKeyDown={(event) => key(event, index)} onClick={() => choose(target.id)}>
      <SwampGlyph id={target.id} /><span>{revealed.includes(target.id) ? target.name : "·"}</span>
    </button>)}
    <InteractiveParticles targets={puzzle.targets} pointer={pointer} onReveal={reveal} darkness={state.mistakes} seed={state.seed} active={state.status === "playing"} />
    <p className="field-whisper" role="status">{note}</p>
  </div>;
}

export default function FireflyLevel({ level, checkpoint = 0, onCheckpoint, onComplete }) {
  const { state, send, elapsed } = useLevelSession({ checkpoint, phases: level.phases, attempts: level.attempts });
  const { say } = useNarrator();
  const { playSound } = useNarrative();
  const [hintRequested, setHintRequested] = useState(false);
  const puzzle = useMemo(() => createFireflyPuzzle(state.seed, state.stage), [state.seed, state.stage]);
  const expected = puzzle.order[state.marks];
  const hint = state.status === "playing" && (hintRequested || state.failures >= 2) ? expected?.hint : "";
  useEffect(() => {
    // Let the route-level narrator cancel the previous chapter before introducing this one.
    const timer = window.setTimeout(() => say(level.id, "intro"), 30);
    return () => window.clearTimeout(timer);
  }, [level.id, say]);
  function begin() {
    const values = new Uint32Array(1); window.crypto.getRandomValues(values);
    send({ type: "start", seed: values[0] });
    say(level.id, "intro", "Apartá la luz que revolotea. Mantené la linterna sobre una raíz y elegí las marcas en el orden del relato.");
  }
  function choose(id) {
    const next = send({ type: id === expected?.id ? "correct" : "wrong" });
    if (!next) return;
    setHintRequested(false);
    if (next.feedback === "wrong" || next.feedback === "retry") {
      playSound("error");
      say(level.id, "error", next.feedback === "retry" ? "Tres velas apagadas. Las marcas cambiaron de lugar; sólo esta vigilia vuelve a empezar." : undefined);
    } else if (next.status === "complete") {
      onComplete(level.id); playSound("reward"); say(level.id, "complete");
    } else if (next.status === "checkpoint") {
      onCheckpoint(level.id, next.stage); playSound("magic");
      say(level.id, "intro", "Un nudo en la raíz guarda tu avance. Ahora el pantano te hablará con acertijos.");
    } else {
      playSound("symbolCorrect", next.marks);
      say(level.id, "intro", `La marca responde. ${next.marks} de cinco voces reunidas.`);
    }
  }
  function requestHint() { setHintRequested(true); say(level.id, "hint", expected?.hint); }
  return <LevelFrame level={level} session={state} onHint={requestHint} hint={hint} instructions="Mové el mouse o apoyá el dedo sobre una raíz durante un instante para apartar las luciérnagas. Luego tocá su marca. Con teclado: Tab o flechas llevan la linterna; Enter elige. Encontrá cinco en orden. Tres errores reinician sólo la vigilia actual. Cada vigilia terminada queda guardada.">
    <ChapterScene chapterId="luciernagas" state={state} onAction={noop} />
    <div className="swamp-night" aria-hidden="true" style={{ opacity: .27 + state.mistakes * .12 }} />
    {state.status === "waiting" && <div className="lantern-rest"><span aria-hidden="true">♧</span><h2>{stageNames[state.stage]}</h2><p>Cinco marcas verdaderas. Otras sólo quieren confundirte.</p><button className="paper-tag" onClick={begin}>Alzar la linterna</button>{checkpoint > 0 && <small>Tu último refugio sigue encendido.</small>}</div>}
    {state.status === "playing" && <>
      <div className="root-inscription" aria-label="Inscripción que indica el orden de las marcas">
        <span>{stageNames[state.stage]}</span>
        {state.stage === 0 ? <ol className="glyph-order" aria-label="Orden de las cinco marcas">{puzzle.order.map((symbol, index) => <li key={symbol.id} data-done={index < state.marks} aria-current={index === state.marks ? "step" : undefined}><SwampGlyph id={symbol.id} /><span className="visually-hidden">{index + 1}. {symbol.name}{index < state.marks ? ", encontrada" : ""}</span></li>)}</ol> : <p className="root-riddle" aria-live="polite">{expected?.riddle}</p>}
        <small>{state.marks} / 5 marcas · {state.stage ? "Interpretá el susurro de la raíz" : "Leé de izquierda a derecha"}</small>
      </div>
      <FireflyField key={state.revision} puzzle={puzzle} state={state} onChoose={choose} />
    </>}
    {state.status === "checkpoint" && <div className="lantern-rest" role="status"><span aria-hidden="true">❧</span><h2>Una raíz recuerda</h2><p>Vigilia {state.stage} guardada. {stageNames[state.stage]} te espera.</p><button className="paper-tag" onClick={() => { send({ type: "continue" }); playSound("paper"); }}>Seguir entre la niebla →</button></div>}
    {state.status === "complete" && <LevelCompletion level={level} elapsed={elapsed} />}
  </LevelFrame>;
}
