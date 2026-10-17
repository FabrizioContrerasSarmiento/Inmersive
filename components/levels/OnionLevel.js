"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChapterScene from "@/components/ChapterScene";
import InteractiveParticles from "@/components/InteractiveParticles";
import LevelFrame from "@/components/levels/LevelFrame";
import SwampGlyph from "@/components/levels/SwampGlyph";
import { useNarrative } from "@/components/NarrativeRuntime";
import { useNarrator } from "@/components/NarratorManager";
import useLevelSession from "@/hooks/useLevelSession";
import { acceptsOnionPiece, createOnionPuzzle } from "@/lib/onionPuzzle";

const marksByStage = [5, 5, 7];
const stageNames = ["El corazón de la cebolla", "Las capas impostoras", "La cebolla en la niebla"];
const clues = [
  "Mirá un instante: el corazón va primero. Las capas crecen hacia afuera.",
  "Leé los sellos, del centro al borde: gota, raíz, hoja, luna y sol. La muesca mira al norte.",
  "Escuchá al pantano: del agua nace la raíz; la hoja saluda a la luna; el sol encuentra la espina y acaba en corona.",
];
const noop = () => {};

function OnionBoard({ puzzle, state, onPlace, onWrong }) {
  const tray = useRef(null);
  const drop = useRef(null);
  const dragRef = useRef(null);
  const pointer = useRef({ x: .5, y: .5, active: false });
  const [drag, setDrag] = useState(null);
  const [turns, setTurns] = useState(() => Object.fromEntries(puzzle.pieces.map((piece) => [piece.id, piece.initialTurn])));
  const [revealed, setRevealed] = useState([]);
  const [previewOver, setPreviewOver] = useState(state.stage !== 0);
  const [note, setNote] = useState("");
  const targets = useMemo(() => puzzle.pieces.map((piece, index) => ({ id: piece.id, x: (index % 5 + .5) / 5, y: (Math.floor(index / 5) + .5) / 2 })), [puzzle]);
  const reveal = useCallback((id) => setRevealed((list) => list.includes(id) ? list : [...list, id]), []);
  const conceal = useCallback((id) => setRevealed((list) => list.filter((item) => item !== id)), []);

  useEffect(() => {
    if (state.stage !== 0) return;
    const timer = window.setTimeout(() => setPreviewOver(true), 3200);
    return () => window.clearTimeout(timer);
  }, [state.stage]);

  function illuminate(event) {
    if (!tray.current) return;
    const bounds = tray.current.getBoundingClientRect();
    pointer.current = { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height, active: true };
  }
  function illuminateFocus(index) { pointer.current = { ...targets[index], active: true }; }
  function rotate(id) {
    setTurns((current) => ({ ...current, [id]: (current[id] + 1) % 4 }));
    setNote("La muesca gira hacia otro punto del reino.");
  }
  function place(id) {
    if (!previewOver || (state.stage === 2 && !revealed.includes(id))) {
      setNote("Apartá la niebla y dejá que aparezca el sello antes de mover esa capa.");
      return;
    }
    const result = onPlace(id, turns[id]);
    setNote(result === "correct" ? "La capa encuentra su lugar." : result === "wrong" ? "La capa vuelve a la mesa; el corazón conserva su forma." : "Esperá a que la tinta termine de asentarse.");
    if (result === "wrong") onWrong();
  }
  function down(event, id) {
    if (!previewOver || event.button !== 0) return;
    if (state.stage === 2 && !revealed.includes(id)) { setNote("Sostené la luz sobre el sello para descubrirlo."); return; }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id, x: event.clientX, y: event.clientY };
    setDrag({ id, dx: 0, dy: 0 });
  }
  function move(event) {
    if (!dragRef.current || dragRef.current.id !== event.currentTarget.dataset.piece) return;
    setDrag({ id: dragRef.current.id, dx: event.clientX - dragRef.current.x, dy: event.clientY - dragRef.current.y });
  }
  function up(event) {
    const active = dragRef.current;
    if (!active || active.id !== event.currentTarget.dataset.piece) return;
    dragRef.current = null;
    setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const bounds = drop.current?.getBoundingClientRect();
    if (bounds && event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom) place(active.id);
  }
  function cancel(event) {
    dragRef.current = null;
    setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  const placed = puzzle.order.slice(0, state.marks);
  return <div className="onion-workspace" data-stage={state.stage + 1}>
    <div className="onion-instruction"><span>{stageNames[state.stage]}</span><p>{clues[state.stage]}</p><small>{state.marks} de {marksByStage[state.stage]} capas en su lugar</small></div>
    <div ref={drop} className="onion-heart" role="group" aria-label="Corazón de la cebolla: soltá aquí la siguiente capa, del centro al exterior">
      <span className="onion-heart-core" aria-hidden="true">✦</span>
      {placed.map((piece, index) => <span key={piece.id} className="onion-placed-layer" style={{ "--layer-size": `${64 + index * 25}px`, "--layer-color": piece.hue }} aria-hidden="true" />)}
      <span className="onion-heart-caption">{state.marks ? "La cebolla recuerda" : "Soltá una capa aquí"}</span>
    </div>
    {state.stage === 0 && !previewOver && <div className="onion-brief-preview" role="status"><span>Del corazón hacia afuera</span><div aria-hidden="true">{puzzle.order.map((piece, index) => <i key={piece.id} style={{ width: `${18 + index * 10}px`, height: `${18 + index * 10}px`, borderColor: piece.hue }} />)}</div><small>Observá las cinco capas antes de ordenarlas.</small></div>}
    <div ref={tray} className="onion-tray" role="group" aria-label="Capas sueltas de cebolla" onPointerMove={illuminate} onPointerDown={illuminate} onPointerLeave={() => { pointer.current.active = false; }} onPointerCancel={() => { pointer.current.active = false; }} onPointerUp={(event) => { if (event.pointerType !== "mouse") pointer.current.active = false; }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) pointer.current.active = false; }}>
      {puzzle.pieces.map((piece, index) => {
        if (placed.some((item) => item.id === piece.id)) return <span key={piece.id} className="onion-empty-place" aria-hidden="true" />;
        const lit = state.stage !== 2 || revealed.includes(piece.id);
        return <div key={piece.id} className="onion-piece-seat" style={{ "--piece-color": piece.hue }}>
          <button type="button" className="onion-piece" data-piece={piece.id} data-lit={lit} data-dragging={drag?.id === piece.id} style={{ "--layer-turn": `${turns[piece.id] * 90 + piece.initialTilt}deg`, "--piece-size": `${46 + Math.min(piece.rank ?? 4, 6) * 3}px`, "--drag-x": `${drag?.id === piece.id ? drag.dx : 0}px`, "--drag-y": `${drag?.id === piece.id ? drag.dy : 0}px` }} aria-label={`${lit ? piece.name : `Capa oculta ${index + 1}`}. ${state.stage ? "Girá la muesca hacia arriba y" : ""} soltá en el corazón. Con teclado, Enter coloca.`} disabled={!previewOver} onFocus={() => illuminateFocus(index)} onPointerDown={(event) => down(event, piece.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onClick={(event) => { if (event.detail === 0) place(piece.id); }} onKeyDown={(event) => { if (event.key.toLowerCase() === "r") { event.preventDefault(); rotate(piece.id); } }}>
            <span className="onion-piece-skin" aria-hidden="true"><SwampGlyph id={piece.symbol} /><i className="onion-notch" /></span>
          </button>
          {state.stage > 0 && <button type="button" className="onion-turn" aria-label={`Girar ${lit ? piece.name : `capa ${index + 1}`}`} disabled={!previewOver} onClick={() => rotate(piece.id)}>↻</button>}
        </div>;
      })}
      {state.stage === 2 && <InteractiveParticles targets={targets} pointer={pointer} onReveal={reveal} onConceal={conceal} seed={state.seed} darkness={1} active returning />}
    </div>
    <p className="onion-note" role="status">{note}</p>
  </div>;
}

export default function OnionLevel({ level, checkpoint = 0, onCheckpoint, onComplete }) {
  const { state, send } = useLevelSession({ checkpoint, phases: 3, attempts: 3, marksByStage });
  const puzzle = useMemo(() => createOnionPuzzle(state.seed, state.stage), [state.seed, state.stage]);
  const { say } = useNarrator();
  const { playSound } = useNarrative();
  const [hintRequested, setHintRequested] = useState(false);
  const hint = hintRequested ? state.stage === 2 ? `La siguiente piel guarda el signo de ${puzzle.order[state.marks]?.name.toLowerCase()}; buscá la muesca al norte.` : "Leé las pieles desde el corazón; la muesca de las capas selladas mira al norte." : "";
  useEffect(() => {
    const timer = window.setTimeout(() => say(level.id, "intro"), 30);
    return () => window.clearTimeout(timer);
  }, [level.id, say]);
  function begin() {
    const values = new Uint32Array(1); window.crypto.getRandomValues(values);
    send({ type: "start", seed: values[0] });
    say(level.id, "intro", clues[state.stage]);
  }
  function place(id, turn) {
    if (!acceptsOnionPiece(puzzle, state.stage, state.marks, id, turn)) return "wrong";
    const next = send({ type: "correct" });
    if (!next) return "wait";
    setHintRequested(false);
    playSound("onionLayer", next.marks);
    if (next.status === "checkpoint") {
      onCheckpoint(level.id, next.stage);
      playSound("magic");
      say(level.id, "intro", "Una piel quedó escrita. El corazón te espera en la siguiente vigilia.");
    } else if (next.status === "complete") onComplete(level.id);
    else say(level.id, "intro", `La capa responde. ${next.marks} de ${marksByStage[state.stage]} pieles en su lugar.`);
    return "correct";
  }
  function wrong() {
    playSound("error");
    say(level.id, "error");
    if (state.stage === 2) { const next = send({ type: "wrong" }); if (next?.feedback === "retry") say(level.id, "error", "Tres pieles falsas. Sólo esta última capa vuelve a empezar."); }
  }
  function requestHint() {
    setHintRequested(true);
    say(level.id, "hint", state.stage === 2 ? `La siguiente piel guarda el signo de ${puzzle.order[state.marks]?.name.toLowerCase()}; la muesca mira al norte.` : undefined);
  }
  return <LevelFrame level={level} session={state} backdrop={<ChapterScene chapterId="pantano" state={{ layerCount: state.marks, solved: state.status === "complete" }} onAction={noop} />} layout={state.stage > 0 && state.status === "playing" ? "flow" : undefined} onHint={requestHint} canRequestHint={state.stage !== 2 || state.failures >= 2} hint={hint} instructions="Arrastrá una piel al corazón de la cebolla. En las capas selladas, girá su muesca hacia arriba antes de soltarla. Con teclado: Tab elige, R gira y Enter coloca. En la última vigilia, sostené la luz sobre cada pieza para leer su signo. Tres errores reinician sólo esa vigilia.">
    {state.status === "waiting" && <div className="lantern-rest onion-rest"><span aria-hidden="true">❧</span><h2>{stageNames[state.stage]}</h2><p>{clues[state.stage]}</p><button className="paper-tag" onClick={begin}>Despertar la cebolla</button>{checkpoint > 0 && <small>Las capas anteriores quedaron guardadas.</small>}</div>}
    {state.status === "playing" && <OnionBoard key={state.revision} puzzle={puzzle} state={state} onPlace={place} onWrong={wrong} />}
    {state.status === "checkpoint" && <div className="lantern-rest onion-rest" role="status"><span aria-hidden="true">✦</span><h2>Una piel recuerda</h2><p>{stageNames[state.stage]} aguarda bajo la niebla.</p><button className="paper-tag" onClick={() => { send({ type: "continue" }); playSound("paper"); say(level.id, "intro", clues[state.stage]); }}>Seguir hacia el corazón →</button></div>}
  </LevelFrame>;
}
