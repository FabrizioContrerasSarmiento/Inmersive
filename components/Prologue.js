"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { useNarrative } from "@/components/NarrativeRuntime";

const passages = [
  ["El libro roto", "Anoche, tres páginas escaparon del Libro de los Cuentos. Con ellas desapareció el final del reino."],
  ["La tinta recuerda", "Una cebolla, un pergamino real y un espejo guardan sus palabras. Nadie puede ser contado por su apariencia, su lugar o su reflejo."],
  ["Tu lugar en el cuento", "Recuperá los tres fragmentos. La cebolla del pantano revelará Duloc; su pergamino, el Castillo del Dragón. El mapa te espera."],
];

export default function Prologue() {
  const [leaf, setLeaf] = useState(0);
  const section = useRef(null), content = useRef(null), marker = useRef(null), index = useRef(0), lastTurn = useRef(0);
  const { playSound } = useNarrative();
  const turn = useCallback((direction) => {
    const next = Math.max(0, Math.min(2, index.current + direction));
    if (next === index.current || performance.now() - lastTurn.current < 500) return;
    index.current = next; lastTurn.current = performance.now();
    setLeaf(next); playSound("page");
  }, [playSound]);
  function touchTurn(event, direction) {
    // A touch following a swipe need not synthesize a mouse click on every browser.
    if (event.pointerType === "touch" && event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY))) turn(direction);
  }
  function clickTurn(event, direction) {
    if (event.nativeEvent.pointerType !== "touch") turn(direction);
  }
  useEffect(() => {
    const element = section.current;
    let scroll = 0, touchStart = null;
    function wheel(event) {
      if (event.ctrlKey) return;
      event.preventDefault();
      scroll += event.deltaY * (event.deltaMode === 1 ? 16 : 1);
      if (Math.abs(scroll) > 65) { turn(Math.sign(scroll)); scroll = 0; }
    }
    function key(event) {
      if (event.target.closest("input,textarea,select,[contenteditable]")) return;
      const direction = ["ArrowRight", "ArrowDown", "PageDown"].includes(event.key) ? 1 : ["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key) ? -1 : 0;
      if (direction) { event.preventDefault(); turn(direction); }
    }
    function down(event) { if (event.pointerType === "touch") touchStart = event.clientY; }
    function up(event) { if (touchStart !== null && Math.abs(touchStart - event.clientY) > 60) turn(Math.sign(touchStart - event.clientY)); touchStart = null; }
    function cancel() { touchStart = null; }
    element.addEventListener("wheel", wheel, { passive: false });
    element.addEventListener("pointerdown", down); element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    return () => { element.removeEventListener("wheel", wheel); element.removeEventListener("pointerdown", down); element.removeEventListener("pointerup", up); element.removeEventListener("pointercancel", cancel); window.removeEventListener("keydown", key); };
  }, [turn]);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(content.current, { opacity: 0, x: 24, rotationY: -9 }, { opacity: 1, x: 0, rotationY: 0, duration: .48, ease: "power2.out", clearProps: "all" });
      if (marker.current) gsap.fromTo(marker.current, { opacity: 0, y: 20, rotate: -5 }, { opacity: 1, y: 0, rotate: 0, duration: .7, delay: .25, clearProps: "all" });
    });
    return () => media.revert();
  }, [leaf]);
  return <section ref={section} className="manuscript prologue" aria-label="Prólogo" aria-describedby="prologue-help">
    <div className="binding" aria-hidden="true" />
    <div className="illuminated-leaf" aria-hidden="true"><span className="ornament">✦</span><span className="initial-letter">{["É", "T", "V"][leaf]}</span><span className="ink-whisper">Había una vez…</span><span className="torn-edge" /></div>
    <div className="reading-leaf">
      <div className="prologue-passage" ref={content} aria-live="polite" aria-atomic="true"><span className="folio">Prólogo · {leaf + 1} / 3</span><h1>{passages[leaf][0]}</h1><p className="story-line">{passages[leaf][1]}</p></div>
      <div className="page-turns"><button onPointerUp={(event) => touchTurn(event, -1)} onClick={(event) => clickTurn(event, -1)} disabled={leaf === 0} aria-label="Página anterior">←</button><span>{leaf + 1} / 3</span><button onPointerUp={(event) => touchTurn(event, 1)} onClick={(event) => clickTurn(event, 1)} disabled={leaf === 2} aria-label="Página siguiente">→</button></div>
      {leaf === 2 && <Link className="map-ribbon" ref={marker} data-cursor="VIAJAR" href="/mapa">Desplegar el mapa →</Link>}
      <p id="prologue-help" className="page-help">Pasá las hojas con las flechas, la rueda o un gesto.</p>
      <span className="page-number" aria-hidden="true">{["i", "ii", "iii"][leaf]}</span>
    </div>
  </section>;
}
