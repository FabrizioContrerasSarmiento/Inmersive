"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import InteractiveParticles from "@/components/InteractiveParticles";
import SwampGlyph from "@/components/levels/SwampGlyph";
import { runePreviewTiming } from "@/lib/runePreviewTiming";

const LIMIT = 40;

export default function RuneCircle({ puzzle, state, onChoose, onTimeout }) {
  const field = useRef(null);
  const pointer = useRef({ x: .5, y: .5, active: false });
  const timeoutCallback = useRef(onTimeout);
  const [mode, setMode] = useState(state.feedback === "runeRetry" || state.feedback === "runeTimeout" ? "blackout" : "preview");
  const [preview, setPreview] = useState(-1);
  const [seconds, setSeconds] = useState(LIMIT);
  const [revealed, setRevealed] = useState([]);
  const [note, setNote] = useState("");
  const found = puzzle.order.slice(0, state.marks).map((symbol) => symbol.id);
  const targets = [...puzzle.targets].sort((a, b) => a.y - b.y || a.x - b.x);
  const reveal = useCallback((id) => setRevealed((list) => list.includes(id) ? list : [...list, id]), []);
  const conceal = useCallback((id) => setRevealed((list) => list.filter((value) => value !== id)), []);
  useEffect(() => { timeoutCallback.current = onTimeout; }, [onTimeout]);

  useEffect(() => {
    if (mode !== "blackout") return;
    const timer = window.setTimeout(() => setMode("preview"), 750);
    return () => window.clearTimeout(timer);
  }, [mode]);
  useEffect(() => {
    if (mode !== "preview") return;
    const timing = runePreviewTiming(puzzle.order.length);
    const timers = timing.lights.map((delay, index) => window.setTimeout(() => setPreview(index), delay));
    timers.push(window.setTimeout(() => setPreview(-2), timing.fadeAt));
    timers.push(window.setTimeout(() => setMode("search"), timing.finish));
    return () => timers.forEach(window.clearTimeout);
  }, [mode, puzzle]);
  useEffect(() => {
    if (mode !== "search") return;
    let remaining = LIMIT * 1000;
    let last = performance.now();
    let fired = false;
    const tick = () => {
      const now = performance.now();
      if (!document.hidden) remaining -= now - last;
      last = now;
      setSeconds(Math.max(0, Math.ceil(remaining / 1000)));
      if (remaining <= 0 && !fired) { fired = true; timeoutCallback.current(); }
    };
    const timer = window.setInterval(tick, 100);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [mode]);

  function lightAt(x, y) {
    pointer.current = { x, y, active: true };
    field.current?.style.setProperty("--lamp-x", `${x * 100}%`);
    field.current?.style.setProperty("--lamp-y", `${y * 100}%`);
  }
  function move(event) {
    const bounds = field.current.getBoundingClientRect();
    lightAt((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
  }
  function choose(id) {
    if (mode !== "search" || found.includes(id)) return;
    if (!revealed.includes(id)) { setNote("Apartá la niebla de esa marca antes de elegirla."); return; }
    setNote("");
    onChoose(id);
  }
  function key(event, index) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
    if (!step) return;
    event.preventDefault();
    const buttons = [...field.current.querySelectorAll(".rune-mark")];
    buttons[(index + step + buttons.length) % buttons.length]?.focus();
  }
  return <div ref={field} className="firefly-field rune-field" data-mode={mode} role="group" aria-label="Círculo de nueve runas. Observá la secuencia; luego apartá la niebla con el cursor, el dedo o el foco del teclado y elegí cinco marcas en orden." onPointerMove={move} onPointerDown={move} onPointerLeave={() => { pointer.current.active = false; }} onPointerCancel={() => { pointer.current.active = false; }} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) pointer.current.active = false; }}>
    <div className="rune-ring" aria-hidden="true" />
    {targets.map((target, index) => {
      const glowing = preview >= 0 && puzzle.order[preview]?.id === target.id;
      const visible = mode === "preview" ? glowing : mode === "search" && revealed.includes(target.id);
      return <button key={target.id} type="button" className="rune-mark" style={{ left: `${target.x * 100}%`, top: `${target.y * 100}%`, "--mark-tilt": `${target.tilt}deg` }} data-symbol={target.id} data-preview={glowing} data-revealed={visible} data-found={found.includes(target.id)} disabled={mode !== "search" || found.includes(target.id)} aria-label={found.includes(target.id) ? `${target.name}, encontrada` : visible ? `Elegir ${target.name}` : `Apartar la niebla de la runa ${index + 1}`} onFocus={() => lightAt(target.x, target.y)} onKeyDown={(event) => key(event, index)} onClick={() => choose(target.id)}><SwampGlyph id={target.id} /><span>{visible ? target.name : "✦"}</span></button>;
    })}
    <InteractiveParticles targets={puzzle.targets} pointer={pointer} onReveal={reveal} onConceal={conceal} darkness={2} seed={state.seed} active={mode === "search"} returning />
    {mode === "blackout" && <div className="rune-blackout" aria-hidden="true" />}
    <div className="rune-caption">{mode === "preview" ? <span role="status" aria-live="polite">{preview === -2 ? "La luz se apaga…" : preview < 0 ? "Observá el círculo…" : `Marca ${preview + 1} de cinco: ${puzzle.order[preview].name}`}</span> : mode === "blackout" ? <span role="status">La luz se apagó. La misma secuencia volverá a mostrarse.</span> : <><span>La niebla regresa. Apartala y recordá el orden.</span><strong role="timer" aria-label={`${seconds} segundos restantes`}>{seconds} s</strong></>}</div>
    {mode === "preview" && <ol className="visually-hidden" aria-label="Secuencia de runas para recordar">{puzzle.order.map((symbol) => <li key={symbol.id}>{symbol.name}</li>)}</ol>}
    <p className="field-whisper" role="status">{note}</p>
  </div>;
}
