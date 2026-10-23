"use client";
import { useEffect, useRef, useState } from 'react';
import { APPROACH_MS, ForestRhythm, RHYTHM_KEYS } from '@/lib/forestRhythm';

export default function RhythmField({ chart, onEvent, onRetry, playSound }) {
  const field = useRef(null), notes = useRef([]), pads = useRef([]), clock = useRef(null);
  const live = useRef({ onEvent, playSound });
  const [paused, setPaused] = useState(false), [failed, setFailed] = useState(false), [hits, setHits] = useState(0);
  const [message, setMessage] = useState('Esperá a que las luciérnagas lleguen al aro. No hace falta activar sonido.');
  const countIn = useRef(null);
  useEffect(() => { live.current = { onEvent, playSound }; }, [onEvent, playSound]);
  useEffect(() => {
    const engine = new ForestRhythm(chart);
    let anchor = performance.now(), frame, stopped = false, isPaused = false, frozen = 0, lastBeat = -1, resumeAt = 0;
    const pulse = [0, 0, 0, 0];
    const now = () => isPaused ? frozen : performance.now() - anchor;
    function process(events) {
      for (const event of events) {
        if (event.type === 'hit') { pulse[event.note.lane] = performance.now(); setHits(engine.hits); setMessage('El sendero responde a tu pulso.'); live.current.playSound('forestNote', event.note.lane); }
        if (event.type === 'hold') { setMessage('Sostené hasta que toda la estela alcance el aro.'); live.current.playSound('forestNote', event.note.lane); }
        if (event.type === 'miss') { setMessage(event.note?.duration ? 'La estela se cortó. Sostené hasta el final de la luz.' : 'La luciérnaga pasó fuera del aro. Observá la próxima marca.'); live.current.playSound('error'); }
        if (event.type === 'failed') { stopped = true; setFailed(true); setMessage('Tres ecos perdidos abrieron un camino falso. El último claro sigue guardado.'); }
        if (event.type === 'complete') stopped = true;
        live.current.onEvent(event, engine.hits, engine.misses);
      }
    }
    function paint(time) {
      if (!field.current) return;
      field.current.dataset.elapsed = String(Math.round(time));
      notes.current.forEach((node, index) => {
        if (!node) return;
        const note = chart.notes[index], state = engine.states[index];
        const y = 12 + (time - (note.at - APPROACH_MS)) / APPROACH_MS * 66;
        node.hidden = ['hit', 'miss'].includes(state) || time < note.at - APPROACH_MS || y > 90;
        node.dataset.state = state;
        node.style.top = `${state === 'holding' ? 78 : y}%`;
        node.style.setProperty('--tail', `${Math.max(0, state === 'holding' ? note.at + note.duration - time : note.duration) / APPROACH_MS * 66}%`);
        // Tail is sized in field pixels; percentage heights would use the tiny head.
        node.style.setProperty('--tail-size', `${Math.max(0, state === 'holding' ? note.at + note.duration - time : note.duration) / APPROACH_MS * field.current.clientHeight * .66}px`);
      });
      pads.current.forEach((pad, lane) => {
        if (!pad) return;
        pad.dataset.held = String(engine.pressed.has(lane));
        pad.dataset.lit = String(performance.now() - pulse[lane] < 480);
        field.current.style.setProperty(`--lane-${lane}`, String(Math.max(.07, 1 - (performance.now() - pulse[lane]) / 1300)));
      });
      const countdownEnd = Math.max(1200, resumeAt);
      if (countIn.current) countIn.current.textContent = time < countdownEnd ? `Prepará las manos · ${Math.max(1, Math.ceil((countdownEnd - time) / 1000))}` : '';
    }
    function draw() {
      if (stopped) return;
      const time = now();
      if (!isPaused) {
        process(engine.tick(time));
        const beat = Math.floor((time - chart.notes[0].at) / chart.beat);
        if (beat !== lastBeat && time >= 1200) { lastBeat = beat; live.current.playSound('forestBeat', (beat % 4 + 4) % 4); }
      }
      paint(time);
      if (!stopped && !isPaused) frame = requestAnimationFrame(draw);
    }
    function input(lane, down) {
      if (stopped || isPaused || now() < resumeAt) return;
      process(down ? engine.down(lane, now()) : engine.up(lane, now())); paint(now());
    }
    function pause() {
      if (stopped || isPaused) return;
      frozen = engine.suspend(now()); isPaused = true; cancelAnimationFrame(frame); setPaused(true); paint(frozen);
    }
    function resume() {
      if (!isPaused || stopped) return;
      anchor = performance.now() - frozen + 2200; resumeAt = frozen;
      isPaused = false; setPaused(false); frame = requestAnimationFrame(draw);
    }
    function keyDown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const lane = ['KeyA', 'KeyS', 'KeyD', 'KeyF'].indexOf(event.code);
      if (lane >= 0) { event.preventDefault(); if (!event.repeat) input(lane, true); }
      if (event.code === 'Escape') pause();
    }
    function keyUp(event) { const lane = ['KeyA', 'KeyS', 'KeyD', 'KeyF'].indexOf(event.code); if (lane >= 0) { event.preventDefault(); input(lane, false); } }
    function visibility() { if (document.hidden) pause(); }
    clock.current = { input, pause, resume };
    window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp); window.addEventListener('blur', pause); document.addEventListener('visibilitychange', visibility);
    frame = requestAnimationFrame(draw);
    return () => { stopped = true; clock.current = null; cancelAnimationFrame(frame); window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp); window.removeEventListener('blur', pause); document.removeEventListener('visibilitychange', visibility); };
  }, [chart]);
  return <div className="rhythm-workspace">
    <div className="rhythm-ledger"><p>A · S · D · F — pulsá cuando la luz cruce el aro. Si trae estela, sostené hasta el final.</p><span>{hits} luces de {chart.notes.length}</span><button className="ink-action" onClick={() => clock.current?.pause()} disabled={paused || failed}>Pausar</button></div>
    <div ref={field} className="rhythm-field" data-failed={failed} role="group" aria-label="Cuatro senderos rítmicos: A, S, D y F">
      <div className="rhythm-count-in" ref={countIn} aria-live="off" />
      {RHYTHM_KEYS.map((key, lane) => <div key={key} className="rhythm-path" style={{ '--lane': lane }}><span className="rhythm-target" aria-hidden="true">{key}</span><i className="rhythm-branch" aria-hidden="true" /></div>)}
      {chart.notes.map((note, index) => <div key={note.id} ref={node => { notes.current[index] = node; }} className="rhythm-firefly" data-note={index} data-lane={note.lane} data-at={note.at} data-duration={note.duration} style={{ left: `${12.5 + note.lane * 25}%` }} aria-hidden="true" hidden><i /><b>✦</b></div>)}
      {failed && <div className="rhythm-interlude" role="status"><svg className="rhythm-false-path" viewBox="0 0 400 240" preserveAspectRatio="none" aria-hidden="true"><path d="M200 245 Q330 195 170 170 T85 95 Q160 60 80 10" /><path d="M65 12 L95 34 M94 10 L65 36" /></svg><h2>Un camino falso</h2><p>Las raíces devuelven este tramo al último claro.</p><button autoFocus className="paper-tag" onClick={onRetry}>Volver al último claro →</button></div>}
      {paused && <div className="rhythm-interlude"><h2>El bosque espera</h2><p>El reloj está detenido. Si sostenías una luz, volverá a acercarse.</p><button autoFocus className="paper-tag" onClick={() => clock.current?.resume()}>Retomar el pulso</button></div>}
    </div>
    <div className="rhythm-pads" role="group" aria-label="Controles táctiles del pulso">
      {RHYTHM_KEYS.map((key, lane) => <button key={key} ref={node => { pads.current[lane] = node; }} type="button" className="rhythm-pad" aria-label={`Sendero ${key}: pulsar o mantener para una estela`} disabled={paused || failed} onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); clock.current?.input(lane, true); }} onPointerUp={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); clock.current?.input(lane, false); }} onPointerCancel={() => clock.current?.pause()} onKeyDown={e => { if (['Enter', 'Space'].includes(e.code)) { e.preventDefault(); if (!e.repeat) clock.current?.input(lane, true); } }} onKeyUp={e => { if (['Enter', 'Space'].includes(e.code)) { e.preventDefault(); clock.current?.input(lane, false); } }} onClick={e => { if (e.detail === 0 && !e.nativeEvent.pointerType) { clock.current?.input(lane, true); clock.current?.input(lane, false); } }}>{key}<small>sendero</small></button>)}
    </div>
    <p className="trial-note" role="status">{message}</p>
  </div>;
}
