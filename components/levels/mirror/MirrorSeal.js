"use client";

import { useState } from "react";
import Link from "next/link";
import { finalMirrorCombination, mirrorShards, shardGlyphs } from "@/lib/mirrorPuzzle";

export default function MirrorSeal({ puzzle, discovered, onCorrect, onWrong, onSound, onNarrate }) {
  const [layers, setLayers] = useState(0), [read, setRead] = useState(false);
  const [dials, setDials] = useState(puzzle.dials);
  const [note, setNote] = useState("El espejo sigue sellado. Las capas despejan; la tinta recuerda el orden.");
  const onion = discovered.has("cebolla-encantada"), scroll = discovered.has("pergamino-real");
  const hasRelics = onion && scroll;
  function openOnion() {
    if (!onion || layers === 3) return;
    const next = layers + 1; setLayers(next); onSound("onionLayer", next);
    setNote(next === 3 ? "La última piel disipa el velo. Los signos del sello quedan a la vista." : "Una piel aparta otra sombra del espejo.");
    if (next === 3) onNarrate("La cebolla apartó la mentira. Ahora la tinta puede elegir el final.");
  }
  function readScroll() { if (!scroll) return; setRead(true); onSound("paper"); onNarrate("Leé de afuera hacia adentro. El pergamino conserva el orden que rompe el sello."); }
  function rotate(index) { if (layers < 3) return; setDials((list) => list.map((value, at) => at === index ? (value + 1) % 4 : value)); onSound("mirrorStep", index); }
  function release() {
    if (!hasRelics || layers !== 3 || !read) { setNote("El sello necesita la cebolla obtenida y la tinta del pergamino recuperado."); return; }
    if (finalMirrorCombination(puzzle.code, dials, layers, read, hasRelics)) onCorrect();
    else { onWrong(); setNote("El sello sigue cerrado. Releé la tinta desde el aro exterior hacia el centro."); }
  }
  const code = puzzle.code.map((id) => mirrorShards.find((item) => item.id === id).name.toLowerCase());
  return <>
    <div className="endgame-verse"><span>El último sello</span><p>{read ? `De afuera hacia adentro: ${code.join(" → ")}.` : "Las capas despejan el engaño. La tinta decide qué historia permanece."}</p><small>{hasRelics ? "Los dos objetos del viaje están en tus manos" : "El libro recuerda qué objetos recuperaste"}</small></div>
    {!hasRelics && <div className="mirror-missing" role="status"><p>Falta recuperar {![onion, scroll].includes(true) ? "la Cebolla encantada y el Pergamino real" : !onion ? "la Cebolla encantada" : "el Pergamino real"}.</p><Link className="ink-action" href="/mapa">Buscar su rastro en el mapa →</Link></div>}
    <div className="mirror-final-seal" data-cleared={layers === 3} style={{ "--veil": 1 - layers / 3 }} role="group" aria-label="Tres aros del sello final">
      {dials.map((value, index) => <button key={index} type="button" className="mirror-dial" data-ring={index} disabled={layers < 3 || !hasRelics} onClick={() => rotate(index)} aria-label={`Girar aro ${index + 1}, ${layers === 3 ? mirrorShards[value].name : "signo oculto"}`}><span>{layers === 3 ? shardGlyphs[mirrorShards[value].id] : "◈"}</span><small>{["Exterior", "Medio", "Centro"][index]}</small></button>)}
    </div>
    <div className="mirror-relics" role="group" aria-label="Objetos obtenidos en el viaje"><button type="button" disabled={!onion || layers === 3} onClick={openOnion}>❧ Cebolla encantada <small>{onion ? `${layers} / 3 capas abiertas` : "Sin recuperar"}</small></button><button type="button" disabled={!scroll || read} onClick={readScroll}>§ Pergamino real <small>{scroll ? read ? "La clave está revelada" : "Leer la tinta recuperada" : "Sin recuperar"}</small></button></div>
    <button type="button" className="paper-tag mirror-unseal" disabled={!hasRelics || layers !== 3 || !read} onClick={release}>Romper el último sello →</button>
    <p className="endgame-note" role="status">{note}</p>
  </>;
}
