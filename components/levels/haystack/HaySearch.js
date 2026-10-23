"use client";
import { useEffect, useRef, useState } from 'react';
import HaystackScene from './HaystackScene';
import { brushHay, canInspectHay, hayObjects } from '@/lib/haystackPuzzle';

export default function HaySearch({ objects, onFound, playSound }) {
  const exposure = useRef(Array(12).fill(0)), brushing = useRef({ index: -1, until: 0, held: false });
  const advance = useRef(() => {});
  const seats = useRef([]), picked = useRef(false), lastPoint = useRef(null);
  const [selected, setSelected] = useState(0), [examined, setExamined] = useState(null);
  const [note, setNote] = useState('Buscá un brillo de acero y un ojo ovalado. Apartá la paja; un clic solo no alcanza.');
  useEffect(() => {
    let frame, last = performance.now(), visible = true;
    function step(now) {
      const dt = Math.max(0, (now - last) / 1000), brush = brushing.current;
      const seconds = visible ? brush.held ? dt : Math.max(0, (Math.min(now, brush.until) - last) / 1000) : 0;
      last = now;
      exposure.current = brushHay(exposure.current, -1, dt);
      if (brush.index >= 0) exposure.current[brush.index] = Math.min(1, exposure.current[brush.index] + seconds * .675);
    }
    advance.current = step;
    function tick(now) {
      step(now);
      seats.current.forEach((node, i) => { if (node) { node.style.setProperty('--cleared', exposure.current[i]); node.dataset.clear = String(canInspectHay(exposure.current, i)); } });
      frame = requestAnimationFrame(tick);
    }
    function stop() { brushing.current = { index: -1, until: 0, held: false }; lastPoint.current = null; }
    function visibility() { visible = !document.hidden; last = performance.now(); stop(); if (!visible) cancelAnimationFrame(frame); else frame = requestAnimationFrame(tick); }
    frame = requestAnimationFrame(tick); window.addEventListener('blur', stop); document.addEventListener('visibilitychange', visibility);
    return () => { advance.current = () => {}; cancelAnimationFrame(frame); window.removeEventListener('blur', stop); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  function inspect(index) {
    if (!canInspectHay(exposure.current, index)) { setNote('Todavía hay demasiada paja. Barré de un lado al otro o mantené Espacio para apartarla.'); return; }
    const object = objects[index]; setExamined(object); setNote(hayObjects[object.kind].description); playSound('paper');
  }
  function move(event, index) {
    if (event.pointerType !== 'mouse' && !event.buttons) return;
    const old = lastPoint.current;
    if (old && Math.hypot(event.clientX - old.x, event.clientY - old.y) > 1) { advance.current(event.timeStamp); brushing.current = { index, until: event.timeStamp + 150, held: false }; }
    lastPoint.current = { x: event.clientX, y: event.clientY };
  }
  function key(event, index) {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[event.key];
    if (delta) { event.preventDefault(); brushing.current.held = false; const next = Math.max(0, Math.min(11, index + delta)); setSelected(next); seats.current[next]?.focus(); }
    if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) { advance.current(event.timeStamp); brushing.current = { index, held: true, until: 0 }; playSound('paper'); } }
    if (event.key === 'Enter') { event.preventDefault(); if (!event.repeat) inspect(index); }
  }
  const needleIndex = objects.findIndex(o => o.kind === 'needle');
  return <div className="hay-workspace">
    <p className="trial-brief">Barré con el cursor o el dedo. Teclado: flechas para explorar, sostené Espacio para barrer y Enter para examinar.</p>
    <div className="hay-field" role="group" aria-label="Pajar: doce zonas para explorar">
      <HaystackScene objects={objects} exposure={exposure} stage={0} marks={0} />
      <div className="hay-grid">{objects.map(({ index, kind }) => <button key={index} ref={node => { seats.current[index] = node; }} className="hay-zone" tabIndex={selected === index ? 0 : -1} aria-label={`Examinar zona ${index + 1}, fila ${Math.floor(index / 4) + 1}, columna ${index % 4 + 1}`} onFocus={() => setSelected(index)} onKeyDown={e => key(e, index)} onKeyUp={e => { if (e.code === 'Space') { e.preventDefault(); advance.current(e.timeStamp); brushing.current.held = false; } }} onBlur={() => { brushing.current.held = false; }} onPointerDown={e => { setSelected(index); lastPoint.current = { x: e.clientX, y: e.clientY }; }} onPointerMove={e => move(e, index)} onPointerCancel={() => { brushing.current.until = 0; lastPoint.current = null; }} onClick={() => inspect(index)}>
        <span className="hay-region-label">{index + 1}</span><span className="hay-object-fallback" aria-hidden="true">{kind === 'needle' ? '♢│' : kind === 'thorn' ? '⌁' : kind === 'bone' ? '☷' : '●│'}</span>
        {index === needleIndex && <i className="hay-glint" aria-hidden="true">✧</i>}
      </button>)}</div>
    </div>
    <p className="trial-note" role="status">{note}</p>
    {examined?.kind === 'needle' && <button className="paper-tag" onClick={() => { if (!picked.current) { picked.current = true; onFound(); } }}>Recoger la aguja →</button>}
  </div>;
}
