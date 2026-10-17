"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChapterScene from "@/components/ChapterScene";
import InteractiveParticles from "@/components/InteractiveParticles";
import LevelFrame from "@/components/levels/LevelFrame";
import SwampGlyph from "@/components/levels/SwampGlyph";
import { useNarrative } from "@/components/NarrativeRuntime";
import { useNarrator } from "@/components/NarratorManager";
import useLevelSession from "@/hooks/useLevelSession";
import { adjacentForestSteps, forestDirection } from "@/lib/forestTrail";
import { createTowerTrial, towerLight, towerMarks, towerSteps } from "@/lib/towerTrial";

const names = ["La escalera de ceniza", "El puente calcinado", "Las cuatro voces del fuego"];
const directions = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const noop = () => {};
const same = (a, b) => Boolean(a && b && a.x === b.x && a.y === b.y);

function TowerBoard({ trial, state, onStep, onRune, onAtmosphere }) {
  const field = useRef(null);
  const pointer = useRef({ x: .5, y: .5, active: false });
  const [elapsed, setElapsed] = useState(0);
  const [note, setNote] = useState("");
  const { playSound } = useNarrative();
  const altar = state.stage === 2 && state.marks >= towerSteps[2];
  const light = altar ? { mode: "altar", lit: false, preview: false } : towerLight(elapsed, state.stage);
  const current = trial.path[Math.min(state.marks, towerSteps[state.stage])];
  const cells = useMemo(() => Array.from({ length: 36 }, (_, index) => ({ x: index % 6, y: Math.floor(index / 6) })), []);
  const targets = useMemo(() => cells.filter((_, i) => i % 2 === 0).map((point) => ({ id: `${point.x}-${point.y}`, x: (point.x + .5) / 6, y: (point.y + .5) / 6 })), [cells]);
  useEffect(() => {
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (!document.hidden) setElapsed((value) => value + Math.min(250, now - previous));
      previous = now;
    }, 100);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    onAtmosphere(light.lit);
    if (light.mode === "fire" || light.mode === "preview") playSound("travelCastillo");
    if (light.mode === "warning") playSound("cover");
  }, [light.mode, light.lit, onAtmosphere, playSound]);
  useEffect(() => { if (!light.preview) field.current?.focus({ preventScroll: true }); }, [light.preview]);
  function illuminate(event) {
    const bounds = field.current.getBoundingClientRect();
    pointer.current = { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height, active: true };
  }
  function move(dx, dy) {
    if (light.preview || altar) return;
    const point = { x: current.x + dx, y: current.y + dy };
    if (point.x < 0 || point.x > 5 || point.y < 0 || point.y > 5) { setNote("La pared termina aquí."); return; }
    setNote(""); onStep(point, light.mode === "fire");
  }
  function key(event) {
    const direction = directions[event.code];
    if (direction && !altar) { event.preventDefault(); if (!event.repeat) move(...direction); }
  }
  const message = { prepare: "El dragón inspira… prepará la memoria.", preview: "Memorizá los pasos numerados antes de que se apaguen.", walk: "Avanzá por el sendero recordado. Si el fuego vuelve, quedate inmóvil.", warning: "El dragón inspira. ¡Detené tus pasos!", fire: "Llamarada: quedate inmóvil bajo la piedra.", altar: "Las cuatro runas esperan el orden que mostró el fuego." }[light.mode];
  const previewRune = state.stage === 2 && light.mode === "preview" ? Math.min(3, Math.floor(Math.max(0, elapsed - 3200) / 2000)) : -1;
  return <div className="tower-workspace" data-mode={light.mode}>
    <div className="endgame-verse"><span>{names[state.stage]}</span><p role="status">{message}</p><small>{Math.min(state.marks, towerSteps[state.stage])} de {towerSteps[state.stage]} pasos · sector {state.stage + 1} de 3</small></div>
    <div ref={field} className="tower-field" tabIndex={0} role="group" aria-label="Escalera de la torre. WASD, flechas o baldosas vecinas para avanzar. No te muevas durante la llamarada." onKeyDown={key} onPointerDown={illuminate} onPointerMove={illuminate} onPointerLeave={() => { pointer.current.active = false; }} onPointerCancel={() => { pointer.current.active = false; }} onPointerUp={(event) => { if (event.pointerType !== "mouse") pointer.current.active = false; }}>
      {cells.map((cell) => {
        const pathIndex = trial.path.findIndex((point) => same(point, cell));
        const obstacle = trial.obstacles.some((point) => same(point, cell));
        const burned = trial.burned.some((point) => same(point, cell));
        const here = same(current, cell);
        const adjacent = adjacentForestSteps(current, cell);
        return <button key={`${cell.x},${cell.y}`} type="button" className="tower-stone" data-safe={pathIndex >= 0} data-lit={light.lit} data-obstacle={obstacle} data-burned={burned} data-current={here} data-visited={pathIndex >= 0 && pathIndex <= state.marks} disabled={light.preview || altar || !adjacent} aria-label={`Baldosa ${cell.x + 1}, ${cell.y + 1}${light.lit && pathIndex >= 0 ? `, paso ${pathIndex}` : obstacle ? ", piedra derrumbada" : burned ? ", zona quemada" : ""}`} onFocus={() => { pointer.current = { x: (cell.x + .5) / 6, y: (cell.y + .5) / 6, active: true }; }} onClick={() => move(cell.x - current.x, cell.y - current.y)}>{here ? "✦" : light.lit && pathIndex >= 0 ? pathIndex : obstacle ? "▤" : burned ? "×" : "·"}</button>;
      })}
      <InteractiveParticles targets={targets} pointer={pointer} onReveal={noop} darkness={3} seed={state.seed} active variant="embers" />
    </div>
    {state.stage === 2 && <div className="tower-runes" role="group" aria-label="Runas del altar final">
      {trial.runes.map((rune) => <button key={rune.id} type="button" data-rune={rune.id} data-glowing={previewRune >= 0 && trial.order[previewRune].id === rune.id} disabled={!altar || trial.order.slice(0, state.marks - towerSteps[2]).some((item) => item.id === rune.id)} onClick={() => onRune(rune.id)} aria-label={`Activar ${rune.name}`}><SwampGlyph id={rune.id} /><span>{rune.name}</span></button>)}
      {light.preview && <p role="status">{previewRune >= 0 ? `${previewRune + 1}. ${trial.order[previewRune].name}` : "Recordá también las cuatro voces."}</p>}
    </div>}
    {!altar && <div className="tower-controls" role="group" aria-label="Pasos en la torre">{[[-1, 0, "oeste", "←"], [0, -1, "norte", "↑"], [0, 1, "sur", "↓"], [1, 0, "este", "→"]].map(([dx, dy, name, glyph]) => <button key={name} type="button" disabled={light.preview} onClick={() => move(dx, dy)} aria-label={`Ir al ${name}`}>{glyph}</button>)}</div>}
    <p className="endgame-note" role="status">{note}</p>
  </div>;
}

export default function TowerLevel({ level, checkpoint = 0, onCheckpoint, onComplete }) {
  const { state, send } = useLevelSession({ checkpoint, phases: 3, attempts: level.attempts, marksByStage: towerMarks, resetOnWrong: true, cooldownMs: 240 });
  const trial = useMemo(() => createTowerTrial(state.seed, state.stage), [state.seed, state.stage]);
  const { say } = useNarrator();
  const { playSound } = useNarrative();
  const [fire, setFire] = useState(false);
  const [hint, setHint] = useState("");
  const atmosphere = useCallback((value) => setFire(value), []);
  useEffect(() => { const timer = window.setTimeout(() => say(level.id, "intro"), 30); return () => window.clearTimeout(timer); }, [level.id, say]);
  function begin() { const seed = window.crypto.getRandomValues(new Uint32Array(1))[0]; send({ type: "start", seed }); }
  function judge(correct) {
    const next = send({ type: correct ? "correct" : "wrong" }); if (!next) return;
    setHint("");
    if (!correct) { playSound("error"); say(level.id, "error"); }
    else if (next.status === "checkpoint") { onCheckpoint(level.id, next.stage); playSound("magic"); say(level.id, "intro", "Un rellano a salvo. La torre conserva el sector que atravesaste."); }
    else if (next.status === "complete") onComplete(level.id);
    else playSound("symbolCorrect", next.marks % 3);
  }
  function requestHint() {
    const index = state.marks;
    const text = index >= towerSteps[state.stage] ? `La siguiente voz tiene nombre de ${trial.order[index - towerSteps[state.stage]]?.name.toLowerCase()}.` : `La siguiente piedra está hacia el ${forestDirection(trial.path[index], trial.path[index + 1])}. Esperá a que pase la llamarada.`;
    setHint(text); say(level.id, "hint", text);
  }
  return <LevelFrame level={level} session={state} onHint={requestHint} canRequestHint={state.failures >= 2} hint={hint} instructions="El fuego muestra un sendero numerado y luego lo oculta. Recordá cada paso y avanzá con WASD, flechas, mouse o controles táctiles. La respiración anuncia cada llamarada: quedarse inmóvil siempre es seguro. Un paso falso devuelve al inicio del sector. En el último rellano, repetí las cuatro runas en el orden iluminado. Dos fallos habilitan un susurro.">
    <ChapterScene chapterId="torre" state={{ fire }} onAction={noop} />
    <div className="tower-veil" aria-hidden="true" />
    {state.status === "waiting" && <div className="lantern-rest"><span aria-hidden="true">♜</span><h2>{names[state.stage]}</h2><p>Escuchá al dragón. El fuego mostrará dónde poner los pies.</p><button type="button" className="paper-tag" onClick={begin}>Esperar la primera llamarada</button>{checkpoint > 0 && <small>Volvés al último rellano guardado.</small>}</div>}
    {state.status === "playing" && <TowerBoard key={state.revision} trial={trial} state={state} onStep={(point, burning) => judge(!burning && same(point, trial.path[state.marks + 1]))} onRune={(id) => judge(trial.order[state.marks - towerSteps[2]]?.id === id)} onAtmosphere={atmosphere} />}
    {state.status === "checkpoint" && <div className="lantern-rest" role="status"><span aria-hidden="true">✧</span><h2>Un rellano recuerda</h2><p>{names[state.stage]} espera más arriba.</p><button type="button" className="paper-tag" onClick={() => { send({ type: "continue" }); playSound("paper"); }}>Subir al siguiente sector →</button></div>}
  </LevelFrame>;
}
