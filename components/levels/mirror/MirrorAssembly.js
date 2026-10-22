"use client";

import { useRef, useState } from "react";
import { fitsMirrorShard, mirrorShards, shardGlyphs } from "@/lib/mirrorPuzzle";
import Shard from "./Shard";

export default function MirrorAssembly({ puzzle, onCorrect, onWrong, onRotate, onReflect }) {
  const board = useRef(null), dragRef = useRef(null), fitted = useRef(new Set());
  const [placed, setPlaced] = useState([]), [selected, setSelected] = useState(null), [drag, setDrag] = useState(null);
  const [turns, setTurns] = useState(() => Object.fromEntries(puzzle.pieces.map((piece) => [piece.id, piece.turn])));
  const [note, setNote] = useState("Seguí los bordes de la fractura y orientá cada signo hacia arriba.");
  function rotate(id) { setTurns((current) => ({ ...current, [id]: (current[id] + 1) % 4 })); onReflect?.(((turns[id] + 1) % 4 - 1.5) * 1.2); onRotate(); }
  function place(id, slot) {
    if (!id || fitted.current.has(id) || placed.includes(slot)) return;
    if (!fitsMirrorShard(id, slot, turns[id])) { onWrong(); setNote("Los bordes no coinciden. El fragmento vuelve a tu mano."); return; }
    if (!onCorrect()) return;
    fitted.current.add(id); setPlaced((list) => [...list, id]); setSelected(null); setNote("La fractura acaba de cerrarse.");
  }
  function down(event, id) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = { id, x: event.clientX, y: event.clientY }; setDrag({ id, dx: 0, dy: 0 }); setSelected(id);
  }
  function move(event) {
    const active = dragRef.current; if (!active) return;
    setDrag({ id: active.id, dx: event.clientX - active.x, dy: event.clientY - active.y });
    onReflect?.(Math.max(-3, Math.min(3, (event.clientX - active.x) / 80)));
  }
  function up(event) {
    const active = dragRef.current; if (!active) return;
    dragRef.current = null; setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const socket = [...board.current.querySelectorAll("[data-socket]")].find((node) => {
      const box = node.getBoundingClientRect(); return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    });
    if (socket) place(active.id, socket.dataset.socket);
  }
  function cancel(event) { dragRef.current = null; setDrag(null); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }
  return <>
    <div className="endgame-verse"><span>Una verdad en cuatro pedazos</span><p>Girá cada signo hacia arriba y reuní los bordes de la fractura.</p><small>{placed.length} de cuatro fragmentos unidos</small></div>
    <div ref={board} className="mirror-repair" role="group" aria-label="Marco del espejo: elegí un hueco para el fragmento seleccionado">
      <svg viewBox="0 0 200 240" className="mirror-repair-glass" aria-hidden="true">{mirrorShards.map((piece) => <path key={piece.id} d={piece.path} data-placed={placed.includes(piece.id)} />)}</svg>
      {mirrorShards.map((piece) => <button key={piece.id} type="button" className="mirror-socket" data-socket={piece.id} data-filled={placed.includes(piece.id)} disabled={placed.includes(piece.id)} style={{ left: `${piece.x * 100}%`, top: `${piece.y * 100}%` }} aria-label={`Encastrar en el hueco de ${piece.name}`} onClick={() => place(selected, piece.id)}>{shardGlyphs[piece.id]}</button>)}
    </div>
    <div className="mirror-piece-tray" role="group" aria-label="Fragmentos para girar y encastrar">
      {puzzle.pieces.map((piece) => <div key={piece.id} className="mirror-piece-seat">{!placed.includes(piece.id) && <><button type="button" data-piece={piece.id} className="mirror-loose-piece" data-selected={selected === piece.id} data-dragging={drag?.id === piece.id} style={{ "--piece-turn": `${turns[piece.id] * 90}deg`, "--drag-x": `${drag?.id === piece.id ? drag.dx : 0}px`, "--drag-y": `${drag?.id === piece.id ? drag.dy : 0}px` }} aria-label={`Fragmento de ${piece.name}. R gira, Enter selecciona; después elegí su hueco.`} onClick={() => setSelected(piece.id)} onKeyDown={(event) => { if (event.key.toLowerCase() === "r") { event.preventDefault(); rotate(piece.id); } }} onPointerDown={(event) => down(event, piece.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}><Shard piece={piece} /></button><button type="button" className="mirror-turn" onClick={() => rotate(piece.id)} aria-label={`Girar ${piece.name}`}>↻</button></>}</div>)}
    </div>
    <p className="endgame-note" role="status">{note}</p>
  </>;
}
