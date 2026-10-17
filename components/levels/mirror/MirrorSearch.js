"use client";

import { useCallback, useRef, useState } from "react";
import InteractiveParticles from "@/components/InteractiveParticles";
import Shard from "./Shard";

export default function MirrorSearch({ puzzle, seed, onCorrect, onWrong }) {
  const field = useRef(null);
  const pointer = useRef({ x: .5, y: .5, active: false });
  const accepted = useRef(new Set());
  const [revealed, setRevealed] = useState([]);
  const [found, setFound] = useState([]);
  const [note, setNote] = useState("Sostené la luz para leer el signo de cada reflejo.");
  const reveal = useCallback((id) => setRevealed((list) => list.includes(id) ? list : [...list, id]), []);
  function lamp(event) {
    const box = field.current.getBoundingClientRect();
    pointer.current = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height, active: true };
  }
  function choose(piece) {
    if (accepted.current.has(piece.id)) return;
    if (!revealed.includes(piece.id)) { setNote("Mantené la luz un instante más; la niebla todavía cubre el signo."); return; }
    if (!piece.real) { onWrong(); setNote("Una grieta atraviesa el signo: ese reflejo es falso."); return; }
    if (!onCorrect()) return;
    accepted.current.add(piece.id); setFound((list) => [...list, piece.id]); setNote(`El fragmento de ${piece.name.toLowerCase()} recuerda el espejo.`);
  }
  return <>
    <div className="endgame-verse"><span>Los reflejos ocultos</span><p>Gota, hoja, luna y sol. Buscá los signos enteros; los ecos tienen una grieta.</p><small>{found.length} de cuatro fragmentos verdaderos</small></div>
    <div ref={field} className="mirror-search" role="group" aria-label="Niebla del espejo. Iluminá con cursor, dedo o foco de teclado; después elegí los signos enteros." onPointerDown={lamp} onPointerMove={lamp} onPointerLeave={() => { pointer.current.active = false; }} onPointerCancel={() => { pointer.current.active = false; }} onPointerUp={(event) => { if (event.pointerType !== "mouse") pointer.current.active = false; }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) pointer.current.active = false; }}>
      {puzzle.targets.map((piece, index) => <button key={piece.id} type="button" className="mirror-hidden-shard" data-shard={piece.id} data-revealed={revealed.includes(piece.id)} data-found={found.includes(piece.id)} disabled={found.includes(piece.id)} style={{ left: `${piece.x * 100}%`, top: `${piece.y * 100}%` }} onFocus={() => { pointer.current = { x: piece.x, y: piece.y, active: true }; }} onClick={() => choose(piece)} aria-label={revealed.includes(piece.id) ? `${piece.real ? "Fragmento" : "Eco"} de ${piece.name}, ${piece.real ? "signo entero" : "signo agrietado"}` : `Iluminar reflejo ${index + 1}`}><Shard piece={piece} falseReflection={!piece.real} /><span>{revealed.includes(piece.id) ? piece.name : "✧"}</span></button>)}
      <InteractiveParticles targets={puzzle.targets} pointer={pointer} onReveal={reveal} seed={seed} darkness={3} active variant="shadow" />
    </div>
    <p className="endgame-note" role="status">{note}</p>
  </>;
}
