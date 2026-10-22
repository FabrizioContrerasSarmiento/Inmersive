"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ChapterScene from "@/components/ChapterScene";
import LevelFrame from "@/components/levels/LevelFrame";
import { useNarrative } from "@/components/NarrativeRuntime";
import { useNarrator } from "@/components/NarratorManager";
import useLevelSession from "@/hooks/useLevelSession";
import { canWalk, guardFacing, guardSectors, inTorch, isWatched, patrolKey } from "@/lib/dulocPatrol";

const titles = ["La puerta de las antorchas", "El patio de los estandartes", "La cámara del sello"];
const start = { x: 0, y: 2 };
const directions = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const noop = () => {};

function GuardBoard({ sector, stage, seed, onCaught, onExit, onNoise, onMove }) {
  const field = useRef(null);
  const position = useRef(start);
  const beatRef = useRef(0);
  const alertRef = useRef(null);
  const caught = useRef(false);
  const dangerTimer = useRef(null);
  const [player, setPlayer] = useState(start);
  const [beat, setBeat] = useState(0);
  const [alert, setAlert] = useState(null);
  const [note, setNote] = useState("Esperá a que las antorchas miren hacia otro lado.");
  const [danger, setDanger] = useState(false);
  const clearDanger = useCallback(() => { window.clearTimeout(dangerTimer.current); dangerTimer.current = null; setDanger(false); }, []);
  const detect = useCallback((point, nextBeat = beatRef.current) => {
    if (caught.current) return;
    const activeAlert = alertRef.current?.until > performance.now() ? alertRef.current.origin : null;
    const seen = isWatched(point, sector, nextBeat, seed, activeAlert);
    if (!seen) { clearDanger(); return; }
    setDanger(true);
    if (!dangerTimer.current) dangerTimer.current = window.setTimeout(() => {
      dangerTimer.current = null;
      const latestAlert = alertRef.current?.until > performance.now() ? alertRef.current.origin : null;
      if (!caught.current && isWatched(position.current, sector, beatRef.current, seed, latestAlert)) {
        caught.current = true; onCaught();
      } else setDanger(false);
    }, 700);
  }, [clearDanger, onCaught, sector, seed]);
  useEffect(() => {
    field.current?.focus();
    const interval = window.setInterval(() => {
      beatRef.current += 1;
      setBeat(beatRef.current);
      if (alertRef.current && alertRef.current.until <= performance.now()) { alertRef.current = null; setAlert(null); }
      detect(position.current, beatRef.current);
    }, 2400 - stage * 180);
    return () => { window.clearInterval(interval); window.clearTimeout(dangerTimer.current); };
  }, [detect, stage]);
  function move(dx, dy) {
    if (caught.current) return;
    const next = { x: position.current.x + dx, y: position.current.y + dy };
    if (!canWalk(next, sector)) { setNote("El muro o un guardia corta el paso."); return; }
    position.current = next; setPlayer(next);
    onMove();
    if (next.x === 6 && next.y === 2) { clearDanger(); caught.current = true; onExit(); return; }
    if (sector.noise.some((item) => patrolKey(item) === patrolKey(next))) {
      alertRef.current = { origin: next, until: performance.now() + 2600 };
      setAlert(next); setNote("¡Crujió una vasija! Buscá sombra o escondite."); onNoise();
    } else setNote(sector.hides.some((item) => patrolKey(item) === patrolKey(next)) ? "La piedra te oculta de las antorchas." : "Un paso silencioso.");
    detect(next);
  }
  function key(event) {
    const dir = directions[event.code];
    if (!dir) return;
    event.preventDefault();
    if (!event.repeat) move(...dir);
  }
  const cells = Array.from({ length: 35 }, (_, index) => ({ x: index % 7, y: Math.floor(index / 7) }));
  return <div className="guard-workspace">
    <div className="guard-verse"><span>{titles[stage]}</span><p>Las antorchas giran con ritmo. Cruzá de sombra en sombra.</p><small>Sector {stage + 1} de 3 · tres oportunidades</small></div>
    <div ref={field} className="guard-field" role="group" tabIndex={0} onKeyDown={key} aria-label="Patio de Duloc. Movete con WASD o flechas; también podés tocar una baldosa vecina o los controles.">
      {cells.map((cell) => {
        const keyCell = patrolKey(cell);
        const guard = sector.guards.find((item) => patrolKey(item) === keyCell);
        const hiding = sector.hides.some((item) => patrolKey(item) === keyCell);
        const noisy = sector.noise.some((item) => patrolKey(item) === keyCell);
        const wall = sector.walls.some((item) => patrolKey(item) === keyCell);
        const watched = sector.guards.some((item) => inTorch(cell, item, beat, seed));
        const here = player.x === cell.x && player.y === cell.y;
        const adjacent = Math.abs(player.x - cell.x) + Math.abs(player.y - cell.y) === 1;
        const glyph = here ? "✦" : guard ? "♜" : wall ? "▤" : hiding ? "❧" : noisy ? "◉" : cell.x === 6 && cell.y === 2 ? "♛" : "·";
        return <button key={keyCell} type="button" className="guard-tile" data-lit={watched} data-here={here} data-hide={hiding} data-noise={noisy} data-wall={wall} data-guard={!!guard} data-exit={cell.x === 6 && cell.y === 2} disabled={!adjacent || !canWalk(cell, sector)} aria-label={here ? "Tu posición" : guard ? "Guardia con antorcha" : hiding ? `Escondite, columna ${cell.x + 1}, fila ${cell.y + 1}` : noisy ? `Objeto ruidoso, columna ${cell.x + 1}, fila ${cell.y + 1}` : `Baldosa ${cell.x + 1}, ${cell.y + 1}${watched ? ", iluminada por una antorcha" : ""}`} onClick={() => move(cell.x - player.x, cell.y - player.y)}>{glyph}{guard && <i className="guard-facing" style={{ transform: `rotate(${Math.atan2(guardFacing(guard, beat, seed).y, guardFacing(guard, beat, seed).x)}rad)` }} aria-hidden="true">➤</i>}</button>;
      })}
      {alert && <span className="guard-alert" role="status">¡RUIDO!</span>}
      {danger && <span className="guard-danger" role="status">La antorcha te alcanza. ¡Salí de la luz!</span>}
    </div>
    <div className="guard-controls" role="group" aria-label="Controles de movimiento">
      {[[-1, 0, "Oeste", "←"], [0, -1, "Norte", "↑"], [0, 1, "Sur", "↓"], [1, 0, "Este", "→"]].map(([dx, dy, name, icon]) => <button key={name} type="button" aria-label={`Ir al ${name.toLowerCase()}`} onClick={() => move(dx, dy)}>{icon}</button>)}
    </div>
    <p className="guard-note" role="status">{note}</p>
  </div>;
}

export default function GuardLevel({ level, checkpoint = 0, onCheckpoint, onComplete }) {
  const { state, send } = useLevelSession({ checkpoint, phases: 3, attempts: 3, marksByStage: [1, 1, 1], resetOnWrong: true, cooldownMs: 250 });
  const { say } = useNarrator();
  const { playSound } = useNarrative();
  const [hintRequested, setHintRequested] = useState(false);
  useEffect(() => { const timer = window.setTimeout(() => say(level.id, "intro"), 30); return () => window.clearTimeout(timer); }, [level.id, say]);
  function begin() {
    const values = new Uint32Array(1); window.crypto.getRandomValues(values);
    send({ type: "start", seed: values[0] });
    say(level.id, "intro", "Mirá el ritmo de las antorchas. Las piedras marcadas con hojas guardan tu sombra.");
  }
  function caught() {
    const next = send({ type: "wrong" }); if (!next) return;
    playSound("error"); say(level.id, "error", "Te vieron. Volvés al comienzo de este sector; los anteriores siguen a salvo.");
    setHintRequested(false);
  }
  function exit() {
    const next = send({ type: "correct" }); if (!next) return;
    playSound("seal");
    if (next.status === "checkpoint") { onCheckpoint(level.id, next.stage); say(level.id, "intro", "Una puerta queda atrás. Los próximos guardias escuchan más de cerca."); }
    else if (next.status === "complete") onComplete(level.id);
  }
  function hint() { setHintRequested(true); say(level.id, "hint", "Las hojas señalan escondites. Contá el giro de cada antorcha antes de pisar el patio."); }
  return <LevelFrame level={level} session={state} onHint={hint} canRequestHint={state.failures >= 2} hint={hintRequested ? "Quedate bajo una hoja mientras gira la luz; los objetos con círculo hacen ruido." : ""} instructions="Atravesá tres sectores hasta la puerta real. WASD, flechas, mouse o controles táctiles mueven una baldosa. Las antorchas giran a ritmo fijo y su luz anuncia dónde miran; una hoja marca escondite, un círculo hace ruido. Si te ven, volvés al inicio del sector. Tras dos fallos podés pedir una pista.">
    <ChapterScene chapterId="guardias" state={state} onAction={noop} />
    <div className="guard-veil" aria-hidden="true" />
    {state.status === "waiting" && <div className="lantern-rest guard-rest"><span aria-hidden="true">♜</span><h2>{titles[state.stage]}</h2><p>Tres patios separan la puerta del sello. Esperá el giro de la antorcha.</p><button type="button" className="paper-tag" onClick={begin}>Cruzar la primera sombra</button>{checkpoint > 0 && <small>Los patios anteriores quedaron guardados.</small>}</div>}
    {state.status === "playing" && <GuardBoard key={state.revision} sector={guardSectors[state.stage]} stage={state.stage} seed={state.seed} onCaught={caught} onExit={exit} onNoise={() => playSound("symbolWrong")} onMove={() => playSound("paper")} />}
    {state.status === "checkpoint" && <div className="lantern-rest guard-rest" role="status"><span aria-hidden="true">♛</span><h2>Una puerta a salvo</h2><p>El siguiente patio tiene menos luz y más oídos.</p><button type="button" className="paper-tag" onClick={() => { send({ type: "continue" }); playSound("paper"); say(level.id, "intro", "Otro patio. Aprendé el nuevo ritmo de las antorchas."); }}>Entrar al siguiente sector →</button></div>}
  </LevelFrame>;
}
