"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChapterScene from "@/components/ChapterScene";
import InteractiveParticles from "@/components/InteractiveParticles";
import LevelFrame from "@/components/levels/LevelFrame";
import { useNarrative } from "@/components/NarrativeRuntime";
import { useNarrator } from "@/components/NarratorManager";
import useLevelSession from "@/hooks/useLevelSession";
import { acceptsDragonFire, createFirePuzzle, fireMarks, fireShieldHints, firstFirePreview, shieldEndpoints, shieldPreviewSegments, snapShieldAngle, traceDragonFire } from "@/lib/dragonFire";

const names = ["El primer reflejo", "La fragua de piedra", "Las cadenas del dragón"];
const verses = ["Orientá el escudo y encendé el brasero I.", "Orientá los tres escudos y guiá el fuego hacia los braseros I y II.", "Guiá cuatro reflejos hacia I, II y III. Los últimos escudos pueden recalentarse."];
const noop = () => {};
const pathFor = (segments) => segments.map(s => `M${s.from.x},${s.from.y}L${s.to.x},${s.to.y}`).join(" ");

function FireBoard({ puzzle, state, onJudge, onFlame, hintDirections }) {
  const arena = useRef(null), drag = useRef(null), locked = useRef(false), timers = useRef(new Set());
  const pointer = useRef({ x: .5, y: .5, active: false });
  const [angles, setAngles] = useState(() => Object.fromEntries(puzzle.shields.map(s => [s.id, s.initialAngle])));
  const [shot, setShot] = useState(null), [firing, setFiring] = useState(false), [hot, setHot] = useState([]), [released, setReleased] = useState(false);
  const [note, setNote] = useState("Cuando estés listo, llamá al fuego.");
  const { playSound } = useNarrative();
  const trace = useMemo(() => traceDragonFire(puzzle, angles), [puzzle, angles]);
  const preview = firstFirePreview(trace);
  const shieldGuides = useMemo(() => shieldPreviewSegments(puzzle, angles), [puzzle, angles]);
  const targets = useMemo(() => [...puzzle.shields, ...puzzle.braziers].map(p => ({ ...p, x: p.x / 1000, y: p.y / 600 })), [puzzle]);
  useEffect(() => {
    locked.current = false;
    const pending = timers.current;
    return () => { pending.forEach(timer => window.clearTimeout(timer)); pending.clear(); drag.current = null; locked.current = true; };
  }, []);
  function later(callback, duration) {
    const timer = window.setTimeout(() => { timers.current.delete(timer); callback(); }, duration);
    timers.current.add(timer);
  }
  function rotate(id, value) {
    if (locked.current || hot.includes(id)) return;
    setAngles(current => ({ ...current, [id]: snapShieldAngle(value) }));
    setShot(null);
  }
  function locate(event) {
    const box = arena.current.getBoundingClientRect();
    return { x: (event.clientX - box.left) / box.width * 1000, y: (event.clientY - box.top) / box.height * 600 };
  }
  function illuminate(event) { const p = locate(event); pointer.current = { x: p.x / 1000, y: p.y / 600, active: true }; }
  function down(event, shield) {
    if (event.button !== 0 || locked.current || hot.includes(shield.id)) return;
    const p = locate(event);
    drag.current = { id: shield.id, point: p, center: shield, angle: angles[shield.id], bearing: Math.atan2(p.y - shield.y, p.x - shield.x), nearCenter: Math.hypot(p.x - shield.x, p.y - shield.y) < 22 };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event) {
    const held = drag.current; if (!held) return;
    const p = locate(event);
    const change = held.nearCenter ? (p.x - held.point.x) * .6 : (Math.atan2(p.y - held.center.y, p.x - held.center.x) - held.bearing) * 180 / Math.PI;
    rotate(held.id, held.angle + change);
  }
  function release(event) {
    if (drag.current) playSound("mirrorStep");
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function shoot() {
    if (locked.current || hot.length) return;
    locked.current = true; setFiring(true); setShot(null); setNote("El dragón inspira… los escudos quedan fijos durante la ráfaga.");
    playSound("cover");
    const result = traceDragonFire(puzzle, angles);
    const correct = acceptsDragonFire(puzzle, result, state.marks);
    const final = correct && state.stage === 2 && state.marks === 2;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    later(() => {
      setShot({ ...result, correct }); onFlame(true); playSound("travelCastillo");
      if (state.stage === 2) {
        const warming = puzzle.shields.filter(s => s.heats && result.shieldIds.includes(s.id)).map(s => s.id);
        setHot(warming); later(() => setHot([]), 2600);
      }
      setNote(correct ? `El brasero ${state.marks + 1} recibe el fuego.` : result.stopped === "stone" ? "La piedra cortó la ráfaga. Se apagan sólo los braseros de esta fase." : result.targetId ? "Ese brasero no era el siguiente, o faltó pasar por un escudo. Esta fase vuelve a empezar." : "El fuego no alcanzó el brasero. Revisá los ángulos de esta fase.");
      if (final) { setReleased(true); playSound("mirrorResolve"); }
      later(() => { onFlame(false); onJudge(correct); setFiring(false); locked.current = false; }, final ? reduced ? 500 : 1500 : reduced ? 300 : 1000);
    }, reduced ? 180 : 600);
  }
  return <div className="fire-workspace">
    <div className="fire-inscription"><h2>{names[state.stage]}</h2><p>{verses[state.stage]}</p><p className="fire-order">{puzzle.braziers.map((b, i) => <span key={b.id} data-lit={i < state.marks} data-next={i === state.marks}>{["I", "II", "III"][i]} {i < state.marks ? "encendido" : i === state.marks ? "siguiente" : "espera"}</span>)}</p></div>
    <p className="fire-notice" role="status">{note}{hot.length > 0 && " El metal está rojo: esperá a que enfríe."}</p>
    {hintDirections && <aside className="fire-hint-directions" role="status" aria-label="Pista de los escudos"><strong>PISTA DE LOS ESCUDOS · brasero {["I", "II", "III"][state.marks]}</strong><div>{puzzle.shields.map((shield, index) => { const direction = hintDirections[shield.id]; return direction && <span key={shield.id} data-shield={shield.id}><b>Escudo {["I", "II", "III", "IV"][index]}</b> <span aria-hidden="true">{direction.arrow}</span> {direction.name} · {direction.angle}°</span>; })}</div><small>Las flechas indican hacia dónde debe salir el fuego de cada escudo.</small></aside>}
    <div ref={arena} className="fire-arena" data-firing={firing} data-released={released} onPointerMove={illuminate} onPointerDown={illuminate} onPointerLeave={() => { pointer.current.active = false; }} onPointerCancel={() => { pointer.current.active = false; }} onPointerUp={(event) => { if (event.pointerType !== "mouse") pointer.current.active = false; }}>
      <svg viewBox="0 0 1000 600" className="fire-tableau" role="img" aria-label={`Fragua con ${puzzle.shields.length} escudos y ${puzzle.braziers.length} braseros numerados. El dragón sopla desde la izquierda.`}>
        <defs><radialGradient id="forge-floor"><stop stopColor="#40302d"/><stop offset="1" stopColor="#100d13"/></radialGradient><filter id="forge-glow"><feGaussianBlur stdDeviation="5"/></filter><pattern id="forge-stone" width="40" height="28" patternUnits="userSpaceOnUse"><rect width="39" height="27" rx="3" fill="#423b3e" stroke="#171116"/></pattern></defs>
        <rect width="1000" height="600" rx="24" fill="url(#forge-floor)"/>
        <g transform={`translate(0 ${puzzle.source.y - 48})`} className="fire-dragon"><path d="M0 4L34 16 52 8 46 35 72 48 45 64 32 83 0 92Z" fill="#493b31" stroke="#ad8350" strokeWidth="3"/><path d="M20 6L10 -14 40 14M45 43L58 49 44 54" fill="#e6bd68"/><circle cx="32" cy="32" r="5" fill="#f4a44a"/></g>
        {puzzle.rocks.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx="10" fill="url(#forge-stone)" stroke="#78695c" strokeWidth="3"/>)}
        {!firing && <g className="fire-guides" aria-hidden="true">
          <path className="fire-preview fire-route" data-kind="current-route" d={pathFor(trace.segments)} />
          {shieldGuides.map((guide, index) => <g key={guide.id} data-shield={guide.id}>
            <path className="fire-preview" data-kind="incoming" d={pathFor([guide.incoming])} />
            <path className="fire-preview" data-kind="outgoing" d={pathFor([index === 0 && preview ? preview : guide.outgoing])} />
          </g>)}
        </g>}
        {shot && <g className="fire-burst"><path d={pathFor(shot.segments)} stroke="#ed6729" strokeWidth="22" filter="url(#forge-glow)"/><path className="fire-beam" d={pathFor(shot.segments)} stroke="#ffe3a0" strokeWidth="6"/></g>}
        {puzzle.braziers.map((b, i) => <g key={b.id} transform={`translate(${b.x} ${b.y})`} className="fire-brazier" data-lit={i < state.marks || shot?.correct && shot.targetId === b.id}>
          <circle r={b.radius + 7} fill="#19141a" stroke={i === state.marks ? "#e1bd71" : "#75634f"} strokeWidth="3"/>
          <path className="brazier-flame" d="M-16 6Q-24 -6 -5 -24Q-8 -11 3 -5Q20 -22 16 1Q14 17 0 18Q-13 18 -16 6Z" fill="#f9b357"/>
          <path d="M-25 11Q0 32 25 11L19 27H-19ZM-12 28L-18 41M12 28L18 41" fill="#6b5235" stroke="#b89562" strokeWidth="3"/>
          <text y="-39" textAnchor="middle">{["I", "II", "III"][i]}</text>
        </g>)}
        {puzzle.shields.map((s, i) => { const [a, b] = shieldEndpoints(s, angles[s.id]); return <g key={s.id} className="fire-shield-art" data-hot={hot.includes(s.id)}>
          <circle cx={s.x} cy={s.y} r="25" fill="#302e34" stroke="#b69a67" strokeWidth="3"/>
          <path d={`M${a.x},${a.y}L${b.x},${b.y}`} stroke="#c6d2d6" strokeWidth="14" strokeLinecap="round"/><circle cx={s.x} cy={s.y} r="8" fill="#d5b371"/>
          <text x={s.x} y={s.y + 56} textAnchor="middle">Escudo {i + 1}</text>
        </g>; })}
        {state.stage === 2 && <g className="fire-prison" transform="translate(890 510)"><path d="M-20 -23L4 -37 22 -9 5 14ZM-26 8L-5 22 -18 42 -40 20ZM15 22L40 5 42 36 20 43Z" fill="#b4d3ce" stroke="#f5e3b1" strokeWidth="2"/><g className="fire-chains" fill="none" stroke="#807461" strokeWidth="7"><path d="M-50 -40L50 45M50 -40L-50 45"/></g></g>}
      </svg>
      <InteractiveParticles targets={targets} pointer={pointer} onReveal={noop} darkness={2} seed={state.seed} active variant="embers" />
      {puzzle.shields.map((s, i) => <button key={s.id} type="button" className="fire-shield-handle" data-shield={s.id} data-angle={angles[s.id]} style={{ left: `${s.x / 10}%`, top: `${s.y / 6}%` }} disabled={firing || hot.includes(s.id)} aria-label={`Escudo ${i + 1}, ${angles[s.id]} grados. Arrastrá para girar o usá los controles inferiores.`} onPointerDown={e => down(e, s)} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onKeyDown={e => { if (["ArrowLeft", "ArrowRight"].includes(e.key)) { e.preventDefault(); rotate(s.id, angles[s.id] + (e.key === "ArrowRight" ? 2.5 : -2.5)); } }} />)}
    </div>
    <div className="fire-adjustments" role="group" aria-label="Controles de rotación de los escudos">
      {puzzle.shields.map((s, i) => <fieldset key={s.id} disabled={firing || hot.includes(s.id)}><legend>Escudo {i + 1}{hot.includes(s.id) ? " · caliente" : ""}</legend><div><button type="button" aria-label={`Girar escudo ${i + 1} a la izquierda`} onClick={() => { rotate(s.id, angles[s.id] - 7.5); playSound("mirrorStep"); }}>↶</button><output>{angles[s.id]}°</output><button type="button" aria-label={`Girar escudo ${i + 1} a la derecha`} onClick={() => { rotate(s.id, angles[s.id] + 7.5); playSound("mirrorStep"); }}>↷</button></div><input type="range" min="0" max="177.5" step="2.5" value={angles[s.id]} aria-label={`Ángulo del escudo ${i + 1}`} onChange={e => rotate(s.id, Number(e.target.value))} /></fieldset>)}
    </div>
    <button type="button" className="paper-tag fire-call" disabled={firing || hot.length > 0} onClick={shoot}>{firing ? "El dragón está soplando…" : hot.length ? "Los escudos se están enfriando…" : "Llamar la ráfaga →"}</button>
    {released && <p className="fire-release" role="status">Las cadenas se rompen. Los fragmentos vuelven a brillar.</p>}
  </div>;
}

export default function TowerLevel({ level, checkpoint = 0, onCheckpoint, onComplete }) {
  const { state, send } = useLevelSession({ checkpoint, phases: 3, attempts: 3, marksByStage: fireMarks, resetOnWrong: true, cooldownMs: 240 });
  const puzzle = useMemo(() => createFirePuzzle(state.seed, state.stage), [state.seed, state.stage]);
  const { say } = useNarrator(); const { playSound } = useNarrative();
  const [fire, setFire] = useState(false), [hintDirections, setHintDirections] = useState(null);
  const flame = useCallback(value => setFire(value), []);
  useEffect(() => { const timer = window.setTimeout(() => say(level.id, "intro"), 30); return () => window.clearTimeout(timer); }, [level.id, say]);
  function begin() { send({ type: "start", seed: window.crypto.getRandomValues(new Uint32Array(1))[0] }); say(level.id, "intro", "El dragón despierta junto a la fragua."); }
  function judge(correct) {
    const next = send({ type: correct ? "correct" : "wrong" }); if (!next) return;
    setHintDirections(null); setFire(false);
    if (!correct) { playSound("error"); say(level.id, "error"); }
    else if (next.status === "checkpoint") { onCheckpoint(level.id, next.stage); playSound("magic"); say(level.id, "intro", "Una cadena cede. La siguiente fragua espera tus escudos."); }
    else if (next.status === "complete") onComplete(level.id);
    else { playSound("seal"); say(level.id, "intro", "Ese brasero ya arde. Ajustá el último reflejo hacia el siguiente número."); }
  }
  function requestHint() {
    setHintDirections(Object.fromEntries(fireShieldHints(puzzle, state.marks).map(direction => [direction.id, direction])));
    say(level.id, "hint", "El reflejo del próximo brasero ya se deja leer en cada escudo.");
  }
  return <LevelFrame level={level} session={state} backdrop={<><ChapterScene chapterId="torre" state={{ ...state, fire }} onAction={noop} /><div className="tower-veil" aria-hidden="true" /></>} layout={state.status === "playing" ? "flow" : undefined} compactDialogue={state.status === "playing"} onHint={requestHint} canRequestHint={state.failures >= 2} instructions="Arrastrá cada escudo, usá ↶/↷ o ajustá su ángulo con el deslizador. El fuego debe pasar por todos los escudos y encender los braseros en orden I, II, III. La línea tenue sólo muestra el primer reflejo. Llamá la ráfaga cuando estés listo: durante el disparo no se puede girar. La piedra bloquea el fuego. Los escudos rojos necesitan enfriarse. Un error apaga sólo los braseros de la fase actual.">
    {state.status === "waiting" && <div className="lantern-rest"><span aria-hidden="true">♜</span><h2>{names[state.stage]}</h2><p>{verses[state.stage]}</p><button type="button" className="paper-tag" onClick={begin}>Entrar a la fragua</button>{checkpoint > 0 && <small>Las cadenas anteriores siguen rotas.</small>}</div>}
    {state.status === "playing" && <FireBoard key={state.revision} puzzle={puzzle} state={state} onJudge={judge} onFlame={flame} hintDirections={hintDirections} />}
    {state.status === "checkpoint" && <div className="lantern-rest" role="status"><span aria-hidden="true">✧</span><h2>Una cadena cede</h2><p>{names[state.stage]}</p><button type="button" className="paper-tag" onClick={() => { send({ type: "continue" }); playSound("paper"); say(level.id, "intro", "El dragón vuelve a respirar junto a los escudos."); }}>Abrir la siguiente fragua →</button></div>}
  </LevelFrame>;
}
