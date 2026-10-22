"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChapterScene from "@/components/ChapterScene";
import InteractiveParticles from "@/components/InteractiveParticles";
import LevelFrame from "@/components/levels/LevelFrame";
import { useNarrative } from "@/components/NarrativeRuntime";
import { useNarrator } from "@/components/NarratorManager";
import useLevelSession from "@/hooks/useLevelSession";
import { adjacentForestSteps, createForestTrail, forestDirection, forestPreviewMs, forestSteps } from "@/lib/forestTrail";

const stageNames = ["El claro que respira", "Entre los árboles torcidos", "La salida que no espera"];
const directions = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
const noop = () => {};
const percent = (value) => (value + .5) * 20;

function ForestField({ trail, state, onStep }) {
  const field = useRef(null);
  const pointer = useRef({ x: .1, y: .5, active: false });
  const [preview, setPreview] = useState(true);
  const [lit, setLit] = useState([]);
  const [note, setNote] = useState("");
  const current = trail.path[state.marks];
  const points = useMemo(() => Array.from({ length: 25 }, (_, index) => ({ x: index % 5, y: Math.floor(index / 5) })), []);
  const targets = useMemo(() => points.map((point) => ({ id: `${point.x}-${point.y}`, x: percent(point.x) / 100, y: percent(point.y) / 100 })), [points]);
  const reveal = useCallback((id) => setLit((list) => list.includes(id) ? list : [...list, id]), []);
  const conceal = useCallback((id) => setLit((list) => list.filter((value) => value !== id)), []);

  useEffect(() => {
    const timer = window.setTimeout(() => setPreview(false), forestPreviewMs[state.stage]);
    return () => window.clearTimeout(timer);
  }, [state.stage]);
  useEffect(() => { if (!preview) field.current?.focus(); }, [preview]);

  function pointLamp(x, y) {
    pointer.current = { x, y, active: true };
    field.current?.style.setProperty("--forest-lamp-x", `${x * 100}%`);
    field.current?.style.setProperty("--forest-lamp-y", `${y * 100}%`);
  }
  function pointerMove(event) {
    if (!field.current) return;
    const bounds = field.current.getBoundingClientRect();
    pointLamp((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
  }
  function step(point) {
    if (preview) return;
    if (!adjacentForestSteps(current, point)) { setNote("El bosque deja avanzar un paso por vez."); return; }
    setNote("");
    pointLamp(percent(point.x) / 100, percent(point.y) / 100);
    onStep(point);
  }
  function walk(dx, dy) {
    if (preview) return;
    const next = { x: current.x + dx, y: current.y + dy };
    if (next.x < 0 || next.x > 4 || next.y < 0 || next.y > 4) { setNote("Las raíces cierran ese borde."); return; }
    step(next);
  }
  function key(event) {
    const direction = directions[event.code];
    if (!direction) return;
    event.preventDefault();
    walk(...direction);
  }
  const previewPoints = trail.path.map((point) => `${percent(point.x)},${percent(point.y)}`).join(" ");
  const visitedPoints = trail.path.slice(0, state.marks + 1).map((point) => `${percent(point.x)},${percent(point.y)}`).join(" ");
  return <div className="forest-workspace">
    <div className="forest-inscription"><span>{stageNames[state.stage]}</span><p>{preview ? "Recordá el sendero mientras la luz todavía habla." : "Sólo la próxima huella es segura. Las demás pueden mentir."}</p><small>{state.marks} de {trail.steps} pasos · tramo {state.stage + 1} de 3</small></div>
    <div ref={field} className="forest-field" data-preview={preview} role="group" tabIndex={preview ? -1 : 0} aria-label="Bosque oscuro: recordá el camino. Usá WASD o flechas, tocá una piedra vecina o usá los controles de movimiento." onKeyDown={key} onPointerMove={pointerMove} onPointerDown={pointerMove} onPointerLeave={() => { pointer.current.active = false; }} onPointerCancel={() => { pointer.current.active = false; }} onPointerUp={(event) => { if (event.pointerType !== "mouse") pointer.current.active = false; }}>
      <svg className="forest-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline className="forest-path-preview" points={previewPoints} /><polyline className="forest-path-visited" points={visitedPoints} /></svg>
      {points.map((point) => {
        const id = `${point.x}-${point.y}`;
        const inPath = trail.path.some((item) => item.x === point.x && item.y === point.y);
        const visited = trail.path.slice(0, state.marks + 1).some((item) => item.x === point.x && item.y === point.y);
        const adjacent = adjacentForestSteps(current, point);
        const present = current.x === point.x && current.y === point.y;
        return <button key={id} type="button" className="forest-stone" style={{ left: `${percent(point.x)}%`, top: `${percent(point.y)}%` }} data-path={inPath} data-visited={visited} data-current={present} data-adjacent={adjacent} data-lit={lit.includes(id)} aria-label={present ? "Tu posición actual" : adjacent ? `Mover al ${forestDirection(current, point)}` : `Piedra del bosque ${point.x + 1}, ${point.y + 1}`} disabled={preview || !adjacent} onFocus={() => pointLamp(percent(point.x) / 100, percent(point.y) / 100)} onClick={() => step(point)}><span aria-hidden="true">{present ? "✦" : preview && inPath ? "❧" : "·"}</span></button>;
      })}
      {Array.from({ length: 4 }, (_, index) => <i key={index} className="forest-shadow" style={{ "--shadow": index }} aria-hidden="true" />)}
      <InteractiveParticles targets={targets} pointer={pointer} onReveal={reveal} onConceal={conceal} seed={state.seed} darkness={2} active={!preview} returning />
    </div>
    <div className="forest-controls" role="group" aria-label="Controles para recorrer el bosque">
      {[[-1, 0, "Oeste", "←"], [0, -1, "Norte", "↑"], [0, 1, "Sur", "↓"], [1, 0, "Este", "→"]].map(([dx, dy, label, glyph]) => <button key={label} type="button" disabled={preview} aria-label={`Ir al ${label.toLowerCase()}`} onClick={() => walk(dx, dy)}>{glyph}</button>)}
    </div>
    <p className="forest-note" role="status">{note}</p>
  </div>;
}

export default function ForestLevel({ level, checkpoint = 0, onCheckpoint, onComplete }) {
  const { state, send } = useLevelSession({ checkpoint, phases: 3, attempts: 3, marksByStage: forestSteps, resetOnWrong: true, cooldownMs: 350 });
  const trail = useMemo(() => createForestTrail(state.seed, state.stage), [state.seed, state.stage]);
  const { say } = useNarrator();
  const { playSound } = useNarrative();
  const [hintRequested, setHintRequested] = useState(false);
  const nextDirection = state.status === "playing" ? forestDirection(trail.path[state.marks], trail.path[state.marks + 1]) : "";
  const hint = hintRequested && state.failures >= 2 ? `El árbol más viejo inclina una rama hacia el ${nextDirection}.` : "";
  useEffect(() => {
    const timer = window.setTimeout(() => say(level.id, "intro"), 30);
    return () => window.clearTimeout(timer);
  }, [level.id, say]);
  function begin() {
    const values = new Uint32Array(1); window.crypto.getRandomValues(values);
    send({ type: "start", seed: values[0] });
    say(level.id, "intro", "Mirá bien mientras el sendero arde. Después, avanzá una piedra por vez, aunque el bosque esconda la luz.");
  }
  function step(point) {
    const expected = trail.path[state.marks + 1];
    const correct = expected?.x === point.x && expected?.y === point.y;
    const next = send({ type: correct ? "correct" : "wrong" });
    if (!next) return;
    setHintRequested(false);
    if (!correct) {
      playSound("error");
      say(level.id, "error", "La sombra te devuelve al último claro. La ruta se mostrará otra vez; recordá su primer giro.");
    } else if (next.status === "checkpoint") {
      onCheckpoint(level.id, next.stage);
      playSound("magic");
      say(level.id, "intro", "Un claro recuerda tus pasos. El siguiente sendero será más largo.");
    } else if (next.status === "complete") onComplete(level.id);
    else {
      playSound("symbolCorrect", next.marks);
      say(level.id, "intro", `La piedra responde. ${next.marks} de ${trail.steps} huellas atravesadas.`);
    }
  }
  function requestHint() {
    setHintRequested(true);
    say(level.id, "hint", `El árbol más viejo inclina una rama hacia el ${nextDirection}.`);
  }
  return <LevelFrame level={level} session={state} onHint={requestHint} canRequestHint={state.failures >= 2} hint={hint} instructions="Observá el camino mientras brilla. Cuando caiga la noche, avanzá a una piedra vecina con WASD, flechas, mouse o los controles táctiles. Una rama falsa te devuelve al último claro guardado. Después de dos fallos en el mismo tramo podés pedir una pista.">
    <ChapterScene chapterId="bosque" state={{ ...state, stageTarget: trail.path.length - 1 }} onAction={noop} />
    <div className="forest-veil" aria-hidden="true" />
    {state.status === "waiting" && <div className="lantern-rest forest-rest"><span aria-hidden="true">♧</span><h2>{stageNames[state.stage]}</h2><p>La luz mostrará el sendero unos segundos. Recordá sus giros antes de entrar en la oscuridad.</p><button className="paper-tag" onClick={begin}>Encender el sendero</button>{checkpoint > 0 && <small>El último claro quedó guardado.</small>}</div>}
    {state.status === "playing" && <ForestField key={state.revision} trail={trail} state={state} onStep={step} />}
    {state.status === "checkpoint" && <div className="lantern-rest forest-rest" role="status"><span aria-hidden="true">❧</span><h2>El claro recuerda</h2><p>Tramo {state.stage} guardado. El próximo sendero se abrirá entre las sombras.</p><button className="paper-tag" onClick={() => { send({ type: "continue" }); playSound("paper"); say(level.id, "intro", "El sendero se iluminará una vez más. Elegí bien cada paso."); }}>Cruzar el siguiente claro →</button></div>}
  </LevelFrame>;
}
