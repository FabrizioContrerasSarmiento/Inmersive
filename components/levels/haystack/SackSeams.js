"use client";
import { useEffect, useRef, useState } from 'react';
import HaystackScene from './HaystackScene';
import { hayTargets, stitchFor, stitchProgress } from '@/lib/haystackPuzzle';

export default function SackSeams({ objects, stage, marks, onStitch, onWrong }) {
  const field = useRef(null), exposure = useRef([]), active = useRef(null), frame = useRef(null), buttons = useRef([]), completed = useRef(new Set());
  const [progress, setProgress] = useState(0), [note, setNote] = useState('El hilo dorado señala la próxima puntada. Llevá la aguja del ojal grande al pequeño.');
  useEffect(() => {
    function stop() { active.current = null; cancelAnimationFrame(frame.current); setProgress(0); }
    window.addEventListener('blur', stop); document.addEventListener('visibilitychange', stop);
    return () => { cancelAnimationFrame(frame.current); window.removeEventListener('blur', stop); document.removeEventListener('visibilitychange', stop); };
  }, []);
  useEffect(() => { buttons.current[marks]?.focus({ preventScroll: true }); }, [marks]);
  function finish(index) {
    if (completed.current.has(index)) return;
    completed.current.add(index); active.current = null; setProgress(0); onStitch(); setNote('La puntada cedió. Seguí el próximo hilo dorado.');
  }
  function start(event, index) {
    if (index !== marks || active.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    active.current = { index, progress: 0, started: event.timeStamp, pointerId: event.pointerId }; setProgress(0);
  }
  function move(event) {
    const drag = active.current; if (!drag || drag.keyboard || drag.pointerId !== event.pointerId) return;
    const bounds = field.current.getBoundingClientRect();
    const result = stitchProgress(stitchFor(stage, drag.index), { x: (event.clientX - bounds.left) / bounds.width * 100, y: (event.clientY - bounds.top) / bounds.height * 100 });
    if (!result.inside) { active.current = null; setProgress(0); setNote('La aguja salió del hilo. Volvé al ojal dorado y seguí la costura.'); onWrong(); return; }
    drag.progress = result.progress; setProgress(result.progress);
  }
  function up(event) {
    const drag = active.current;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (!drag || drag.keyboard) return;
    if (drag.progress >= .9 && event.timeStamp - drag.started >= 240) finish(drag.index);
    else { active.current = null; setProgress(0); setNote('Seguí el hilo hasta el ojal pequeño antes de soltar.'); }
  }
  function keyboard(event, index) {
    if (!['Space', 'Enter'].includes(event.code) || event.repeat || index !== marks || active.current) return;
    event.preventDefault(); active.current = { index, keyboard: true, started: event.timeStamp };
    function draw(now) {
      const held = active.current; if (!held?.keyboard) return;
      const amount = Math.min(1, (now - held.started) / 950); setProgress(amount);
      if (amount === 1) finish(held.index); else frame.current = requestAnimationFrame(draw);
    }
    frame.current = requestAnimationFrame(draw);
  }
  function releaseKey(event) {
    if (!['Space', 'Enter'].includes(event.code)) return;
    event.preventDefault();
    const held = active.current;
    if (held?.keyboard && event.timeStamp - held.started >= 950) finish(held.index);
    else cancel();
  }
  function cancel() { active.current = null; cancelAnimationFrame(frame.current); setProgress(0); }
  return <div className="hay-workspace">
    <p className="trial-brief">Aguja en mano · {marks}/{hayTargets[stage]} costuras sueltas. Arrastrá por el hilo dorado. Con teclado, sostené Espacio o Enter sobre la puntada.</p>
    <div ref={field} className="hay-field sack-field" role="group" aria-label="Costuras del saco encantado">
      <HaystackScene objects={objects} exposure={exposure} stage={stage} marks={marks} />
      <svg className="sack-thread" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: hayTargets[stage] }, (_, index) => { const s = stitchFor(stage, index); return <g key={index} data-current={index === marks} data-done={index < marks}><path d={`M${s.x} ${s.y} Q${s.x + 7} ${s.y + 3} ${s.endX} ${s.endY}`} /><circle cx={s.endX} cy={s.endY} r="1.4" />{index === marks && <path className="seam-needle" d={`M${s.x + (s.endX - s.x) * progress} ${s.y + (s.endY - s.y) * progress} l2 -5`} />}</g>; })}
      </svg>
      {Array.from({ length: hayTargets[stage] }, (_, index) => { const s = stitchFor(stage, index); return <button ref={node => { buttons.current[index] = node; }} key={index} type="button" className="seam-eye" style={{ left: `${s.x}%`, top: `${s.y}%` }} disabled={index !== marks} aria-label={`Descoser puntada ${index + 1}: mantener Espacio o Enter, o arrastrar hasta el otro extremo`} data-current={index === marks} data-done={index < marks} onPointerDown={e => start(e, index)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onKeyDown={e => keyboard(e, index)} onKeyUp={releaseKey} onBlur={cancel}>{index < marks ? '✓' : index + 1}</button>; })}
    </div>
    <p className="trial-note" role="status">{note}</p>
  </div>;
}
