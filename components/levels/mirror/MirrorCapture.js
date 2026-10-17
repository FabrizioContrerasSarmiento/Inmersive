"use client";

import { useEffect, useRef, useState } from "react";
import { stepEscapingShard } from "@/lib/mirrorPuzzle";
import Shard from "./Shard";

export default function MirrorCapture({ puzzle, onCorrect }) {
  const field = useRef(null), nodes = useRef(new Map());
  const models = useRef(puzzle.pieces.map((piece) => ({ ...piece, caught: false })));
  const held = useRef(null), target = useRef(null), dragging = useRef(null);
  const callback = useRef(onCorrect), wake = useRef(() => {});
  const [selected, setSelected] = useState(null), [caught, setCaught] = useState([]);
  const [note, setNote] = useState("Guiá cada reflejo al círculo y anclalo.");
  useEffect(() => { callback.current = onCorrect; }, [onCorrect]);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = null, previous = 0, disposed = false;
    function schedule() { if (!disposed && frame === null && !document.hidden) frame = requestAnimationFrame(tick); }
    function tick(now) {
      frame = null;
      const dt = previous ? Math.min(.05, (now - previous) / 1000) : .016; previous = now;
      for (const piece of models.current) {
        if (piece.caught) continue;
        stepEscapingShard(piece, held.current === piece.id ? target.current : null, dt, motion.matches);
        const node = nodes.current.get(piece.id);
        if (node) { node.style.left = `${piece.x * 100}%`; node.style.top = `${piece.y * 100}%`; }
      }
      if (!motion.matches || held.current) schedule();
    }
    function visibility() { previous = 0; if (document.hidden) { cancelAnimationFrame(frame); frame = null; } else schedule(); }
    wake.current = schedule;
    document.addEventListener("visibilitychange", visibility); motion.addEventListener("change", schedule); schedule();
    return () => { disposed = true; cancelAnimationFrame(frame); wake.current = () => {}; document.removeEventListener("visibilitychange", visibility); motion.removeEventListener("change", schedule); };
  }, []);
  function select(id) {
    const piece = models.current.find((item) => item.id === id);
    if (!piece || piece.caught) return;
    held.current = id; target.current = { x: piece.x, y: piece.y }; setSelected(id); wake.current();
  }
  function guide(event) {
    const box = field.current.getBoundingClientRect();
    target.current = { x: Math.max(.09, Math.min(.91, (event.clientX - box.left) / box.width)), y: Math.max(.09, Math.min(.91, (event.clientY - box.top) / box.height)) };
    wake.current();
  }
  function anchor() {
    const piece = models.current.find((item) => item.id === held.current);
    if (!piece || piece.caught) { setNote("Elegí primero un reflejo."); return; }
    if (Math.hypot(piece.x - .5, piece.y - .5) > .13) { setNote("El reflejo aún está fuera del círculo."); return; }
    if (!callback.current()) return;
    piece.caught = true; held.current = null; target.current = null; setSelected(null);
    setCaught((list) => [...list, piece.id]); setNote("El círculo conserva el reflejo.");
  }
  function down(event, id) { if (event.button !== 0) return; select(id); dragging.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); guide(event); }
  function up(event) {
    if (dragging.current !== event.pointerId) return;
    dragging.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    anchor();
  }
  function cancel(event) { dragging.current = null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }
  function nudge(dx, dy) {
    if (!held.current || !target.current) { setNote("Elegí el fragmento que querés guiar."); return; }
    target.current = { x: Math.max(.09, Math.min(.91, target.current.x + dx * .045)), y: Math.max(.09, Math.min(.91, target.current.y + dy * .045)) }; wake.current();
  }
  function key(event) {
    const direction = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[event.code];
    if (direction) { event.preventDefault(); nudge(...direction); }
  }
  return <>
    <div className="endgame-verse"><span>Lo que el espejo quiere olvidar</span><p>Los fragmentos huyen. Sujetá uno y guialo despacio hasta el círculo.</p><small>{caught.length} de cuatro reflejos anclados</small></div>
    <div ref={field} className="mirror-capture" role="group" aria-label="Círculo para atrapar reflejos. Arrastrá o seleccioná un fragmento; usá flechas y Anclar reflejo." onKeyDown={key}>
      <div className="mirror-catch-circle" aria-hidden="true">✧</div>
      {puzzle.pieces.map((piece) => !caught.includes(piece.id) && <button key={piece.id} type="button" className="escaping-shard" data-shard={piece.id} data-held={selected === piece.id} ref={(node) => { if (node) nodes.current.set(piece.id, node); else nodes.current.delete(piece.id); }} style={{ left: `${piece.x * 100}%`, top: `${piece.y * 100}%` }} aria-label={`Guiar fragmento de ${piece.name}`} onFocus={() => { if (held.current !== piece.id) select(piece.id); }} onPointerDown={(event) => down(event, piece.id)} onPointerMove={(event) => { if (dragging.current === event.pointerId) guide(event); }} onPointerUp={up} onPointerCancel={cancel} onClick={(event) => { if (event.detail === 0) { if (held.current === piece.id) anchor(); else select(piece.id); } }}><Shard piece={piece} /></button>)}
    </div>
    <div className="mirror-guides" role="group" aria-label="Guiar el reflejo elegido">{[[-1, 0, "izquierda", "←"], [0, -1, "arriba", "↑"], [0, 1, "abajo", "↓"], [1, 0, "derecha", "→"]].map(([dx, dy, name, icon]) => <button key={name} type="button" onClick={() => nudge(dx, dy)} aria-label={`Guiar hacia ${name}`}>{icon}</button>)}<button type="button" className="paper-tag" onClick={anchor}>Anclar reflejo</button></div>
    <p className="endgame-note" role="status">{note}</p>
  </>;
}
