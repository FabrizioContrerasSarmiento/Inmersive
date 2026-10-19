"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ChapterScene from "@/components/ChapterScene";
import LevelFrame from "@/components/levels/LevelFrame";
import { useNarrative } from "@/components/NarrativeRuntime";
import { useNarrator } from "@/components/NarratorManager";
import useLevelSession from "@/hooks/useLevelSession";
import { acceptsRoyalPhrase, acceptsRoyalSeal, cipherSigns, createRoyalCipher, directionForTurn } from "@/lib/royalCipher";

const titles = ["La clave de las marcas", "Los sellos del decreto", "La frase escondida"];
const sealVerses = ["Aquello que recordó la primera runa", "Aquello que guardó el corazón", "Aquello que abrió el bosque", "Aquello que rige las torres"];
const noop = () => {};

function DirectionMark({ turn }) {
  const direction = directionForTurn(turn);
  return <span className="cipher-direction" data-direction={direction.name}><span className="cipher-compass-arrow" style={{ transform: `rotate(${direction.rotation}deg)` }} aria-hidden="true">↑</span> {direction.name}</span>;
}

function SymbolPhase({ puzzle, progress, onCorrect, onWrong }) {
  const [note, setNote] = useState("Leé la inscripción antes de elegir una palabra.");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const stop = window.setTimeout(() => setReady(false), 0);
    const timer = window.setTimeout(() => setReady(true), 275);
    return () => { window.clearTimeout(stop); window.clearTimeout(timer); };
  }, [progress]);
  const sign = puzzle.signs[progress];
  if (!sign) return null;
  function choose(value) {
    if (value === sign.concept) { if (onCorrect()) setNote("La tinta reconoce la marca."); }
    else { onWrong(); setNote("Esa palabra no pertenece a esta marca."); }
  }
  return <div className="cipher-workspace">
    <div className="cipher-verse"><span>{titles[0]}</span><p>Cuatro marcas, cuatro recuerdos. ¿Qué palabra guarda cada signo?</p><small>{progress} de 4 signos leídos</small></div>
    <div className="cipher-symbol-chamber" role="group" aria-label="Interpretar el símbolo del pergamino">
      <span className="cipher-glyph" aria-label={`Símbolo ${progress + 1}`}>{sign.glyph}</span>
      <p>{sign.clue}</p>
      <div className="cipher-choices">{cipherSigns.map((item) => <button key={item.id} type="button" disabled={!ready} onClick={() => choose(item.concept)}>{item.concept}</button>)}</div>
      <small>Recordá la runa, las capas, el bosque y las torres.</small>
    </div>
    <p className="cipher-note" role="status">{note}</p>
  </div>;
}

function SealPhase({ puzzle, onCorrect, onWrong }) {
  const dragRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const [turns, setTurns] = useState(() => Object.fromEntries(puzzle.pieces.map((item) => [item.id, item.initialTurn])));
  const [placed, setPlaced] = useState({});
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState("Las muescas deben mirar hacia el rumbo grabado en cada hueco.");
  function rotate(id) { setTurns((current) => ({ ...current, [id]: (current[id] + 1) % 4 })); }
  function place(id, slot) {
    if (!id || Object.values(placed).includes(id) || placed[slot]) return;
    if (!acceptsRoyalSeal(puzzle, slot, id, turns[id])) { onWrong(); setNote("El sello vuelve a la mesa. Revisá su historia y la dirección de la muesca."); return; }
    const result = onCorrect(); if (!result) return;
    setPlaced((current) => ({ ...current, [slot]: id })); setSelected(null); setNote("La cera recibió un signo verdadero.");
  }
  function down(event, id) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id, x: event.clientX, y: event.clientY };
    setDrag({ id, dx: 0, dy: 0 });
  }
  function move(event) {
    const active = dragRef.current;
    if (active?.id !== event.currentTarget.dataset.seal) return;
    setDrag({ id: active.id, dx: event.clientX - active.x, dy: event.clientY - active.y });
  }
  function up(event) {
    const active = dragRef.current;
    if (active?.id !== event.currentTarget.dataset.seal) return;
    dragRef.current = null; setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const target = [...document.querySelectorAll(".cipher-slot")].find((item) => {
      const box = item.getBoundingClientRect();
      return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    });
    if (target) place(active.id, Number(target.dataset.index));
    else setSelected(active.id);
  }
  function cancel(event) { dragRef.current = null; setDrag(null); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }
  return <div className="cipher-workspace">
    <div className="cipher-verse"><span>{titles[1]}</span><p>Del primer recuerdo a las torres. Las muescas siguen el compás del reino.</p><small>{Object.keys(placed).length} de 4 sellos fijados</small></div>
    <div className="cipher-decree" role="group" aria-label="Posiciones del decreto real">
      {sealVerses.map((verse, index) => <button key={verse} type="button" data-index={index} className="cipher-slot" data-filled={!!placed[index]} aria-label={`Hueco ${index + 1}: ${verse}. Muesca al ${directionForTurn(puzzle.sealTurns[index]).name}`} onClick={() => place(selected, index)}><span>{placed[index] ? puzzle.pieces.find((item) => item.id === placed[index])?.glyph : "◇"}</span><small>{verse}<br /><DirectionMark turn={puzzle.sealTurns[index]} /></small></button>)}
    </div>
    <div className="cipher-seal-tray" role="group" aria-label="Sellos sueltos y falsos">
      {puzzle.pieces.map((piece) => <div key={piece.id} className="cipher-seal-seat">
        {!Object.values(placed).includes(piece.id) && <><button type="button" data-seal={piece.id} className="cipher-seal" data-selected={selected === piece.id} style={{ "--seal-turn": `${turns[piece.id] * 90}deg`, "--drag-x": `${drag?.id === piece.id ? drag.dx : 0}px`, "--drag-y": `${drag?.id === piece.id ? drag.dy : 0}px` }} aria-label={`Sello ${piece.glyph}. Girar con R, seleccionar con Enter o arrastrar hacia un hueco.`} onPointerDown={(event) => down(event, piece.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onClick={() => setSelected(piece.id)} onKeyDown={(event) => { if (event.key.toLowerCase() === "r") { event.preventDefault(); rotate(piece.id); } }}><span>{piece.glyph}<i aria-hidden="true" /></span></button><button type="button" className="cipher-turn" aria-label={`Girar sello ${piece.glyph}`} onClick={() => rotate(piece.id)}>↻</button></>}
      </div>)}
    </div>
    <p className="cipher-note" role="status">{note}</p>
  </div>;
}

function PhrasePhase({ puzzle, onCorrect, onWrong }) {
  const phraseRef = useRef(null);
  const dragRef = useRef(null);
  const [drag, setDrag] = useState(null);
  const [turns, setTurns] = useState(() => Object.fromEntries(puzzle.pieces.map((item) => [item.id, item.initialTurn])));
  const [selected, setSelected] = useState(null);
  const [slots, setSlots] = useState([null, null, null]);
  const [note, setNote] = useState("La inscripción conserva el orden, la muesca revela el sentido.");
  function rotate(id) { setTurns((current) => ({ ...current, [id]: (current[id] + 1) % 4 })); }
  function place(index, id = selected, turn = turns[id]) {
    if (!id) return;
    setSlots((current) => current.map((item, at) => at === index ? { id, turn } : item));
    setSelected(id);
  }
  function down(event, id) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id, turn: turns[id], x: event.clientX, y: event.clientY };
    setDrag({ id, dx: 0, dy: 0 });
  }
  function move(event) {
    const active = dragRef.current;
    if (active?.id !== event.currentTarget.dataset.seal) return;
    setDrag({ id: active.id, dx: event.clientX - active.x, dy: event.clientY - active.y });
  }
  function up(event) {
    const active = dragRef.current;
    if (active?.id !== event.currentTarget.dataset.seal) return;
    dragRef.current = null;
    setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const target = [...(phraseRef.current?.querySelectorAll("[data-index]") ?? [])].find((item) => {
      const box = item.getBoundingClientRect();
      return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    });
    if (target) place(Number(target.dataset.index), active.id, active.turn);
    else setSelected(active.id);
  }
  function cancel(event) {
    dragRef.current = null;
    setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function submit() {
    if (slots.some((item) => !item)) { setNote("Faltan signos en la frase."); return; }
    if (acceptsRoyalPhrase(puzzle, slots)) { onCorrect(); return; }
    onWrong(); setNote("La frase no despierta. Revisá el orden y las muescas antes del próximo intento.");
  }
  const orderVerse = puzzle.variant ? "Lo que abrió tus pasos despierta lo que recordó la runa; las torres esperan al final." : "Lo que recordó la runa abre el paso que salvó tus pies; las torres esperan al final.";
  return <div className="cipher-workspace cipher-workspace--phrase">
    <div className="cipher-verse"><span>{titles[2]}</span><p>{orderVerse}</p><small>Tres signos abren una sola frase</small></div>
    <div className="cipher-phrase" role="group" aria-label="Descifrar la frase del decreto">
      <p>{puzzle.variant ? "EL ___ DEVUELVE LA ___ AL ___" : "LA ___ ABRE EL ___ AL ___"}</p>
      <div ref={phraseRef} className="cipher-phrase-slots">{slots.map((item, index) => <button type="button" key={index} data-index={index} data-piece={item?.id ?? ""} data-turn={item?.turn ?? ""} onClick={() => place(index)} aria-label={`Palabra ${index + 1}. Muesca requerida al ${directionForTurn(puzzle.phraseTurns[index]).name}. ${item ? `Símbolo ${puzzle.pieces.find((piece) => piece.id === item.id)?.glyph}, muesca colocada al ${directionForTurn(item.turn).name}` : "Vacía"}`}>
        {item ? <span className="cipher-phrase-placed" style={{ "--seal-turn": `${item.turn * 90}deg` }}>{puzzle.pieces.find((piece) => piece.id === item.id)?.glyph}<i aria-hidden="true" /></span> : <span className="cipher-phrase-empty">◇</span>}
        {item && <small className="cipher-phrase-choice">Colocada: <DirectionMark turn={item.turn} /></small>}
        <small className="cipher-phrase-target">Muesca: <DirectionMark turn={puzzle.phraseTurns[index]} /></small>
      </button>)}</div>
    </div>
    <div className="cipher-phrase-tray" role="group" aria-label="Signos para la frase">
      {puzzle.pieces.map((piece) => <div key={piece.id} className="cipher-seal-seat"><button type="button" className="cipher-seal" data-seal={piece.id} data-selected={selected === piece.id} style={{ "--seal-turn": `${turns[piece.id] * 90}deg`, "--drag-x": `${drag?.id === piece.id ? drag.dx : 0}px`, "--drag-y": `${drag?.id === piece.id ? drag.dy : 0}px` }} aria-label={`Seleccionar o arrastrar símbolo ${piece.glyph}. Girar con R.`} onPointerDown={(event) => down(event, piece.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onClick={() => setSelected(piece.id)} onKeyDown={(event) => { if (event.key.toLowerCase() === "r") { event.preventDefault(); rotate(piece.id); } }}><span>{piece.glyph}<i aria-hidden="true" /></span></button><button type="button" className="cipher-turn" aria-label={`Girar símbolo ${piece.glyph}`} onClick={() => rotate(piece.id)}>↻</button></div>)}
    </div>
    <button type="button" className="paper-tag cipher-submit" onClick={submit}>Leer el decreto →</button>
    <p className="cipher-note" role="status">{note}</p>
  </div>;
}

export default function RoyalCodeLevel({ level, checkpoint = 0, onCheckpoint, onComplete }) {
  const { state, send } = useLevelSession({ checkpoint, phases: 3, attempts: 3, marksByStage: [4, 4, 1], cooldownMs: 250 });
  const puzzle = useMemo(() => createRoyalCipher(state.seed, state.stage), [state.seed, state.stage]);
  const { say } = useNarrator();
  const { playSound } = useNarrative();
  const [hintCount, setHintCount] = useState(0);
  useEffect(() => { const timer = window.setTimeout(() => say(level.id, "intro"), 30); return () => window.clearTimeout(timer); }, [level.id, say]);
  function begin() {
    const values = new Uint32Array(1); window.crypto.getRandomValues(values);
    send({ type: "start", seed: values[0] });
    say(level.id, "intro", "El pergamino no entrega nada gratis. Recordá qué te enseñó cada lugar.");
  }
  function correct() {
    const next = send({ type: "correct" }); if (!next) return false;
    playSound("seal");
    if (next.status === "checkpoint") { onCheckpoint(level.id, next.stage); setHintCount(0); say(level.id, "intro", "La tinta cambió de forma. Acercate a la siguiente inscripción."); }
    else if (next.status === "complete") onComplete(level.id);
    else say(level.id, "intro", `Una marca encuentra lugar. ${next.marks} de 4.`);
    return true;
  }
  function wrong() {
    const next = send({ type: "wrong" }); if (!next) return;
    playSound("error"); say(level.id, "error", next.feedback === "retry" ? "Tres lecturas falsas. Sólo esta fase vuelve a escribirse." : "Esa marca no convence a la tinta. Mirá el cuento, no el azar.");
  }
  function hint() {
    const count = hintCount + 1; setHintCount(count);
    const phraseHint = count === 1 ? "El verso conserva el orden de los recuerdos del viaje." : "La muesca dibujada en cada hueco guía el giro de su sello.";
    say(level.id, "hint", state.stage === 2 ? phraseHint : "La runa recuerda, la cebolla tiene capas, el bosque abre camino y Duloc guarda el reino.");
  }
  const hintText = hintCount ? state.stage === 2 ? hintCount === 1 ? "El verso da el orden de los recuerdos." : "Cada hueco muestra hacia dónde debe mirar la muesca." : "Cada signo nombra algo vivido antes de llegar a Duloc." : "";
  const phrasePlaying = state.stage === 2 && state.status === "playing";
  return <LevelFrame level={level} session={state} backdrop={<><ChapterScene chapterId="duloc" state={state} onAction={noop} /><div className="cipher-veil" aria-hidden="true" /></>} layout={phrasePlaying ? "flow" : undefined} compactDialogue={phrasePlaying} onHint={hint} canRequestHint={state.failures >= 2} hint={hintText} instructions="Primero relacioná marcas con recuerdos de los niveles anteriores. Después arrastrá o seleccioná sellos y colocá cada uno en su verso, girando la muesca con R o ↻. Por último armá la frase con tres signos y su orientación; Enter o Espacio activan los controles. Hay tres intentos por fase, y las fases superadas quedan guardadas.">
    {state.status === "waiting" && <div className="lantern-rest cipher-rest"><span aria-hidden="true">§</span><h2>{titles[state.stage]}</h2><p>La tinta conserva señales del pantano, las capas y el bosque.</p><button type="button" className="paper-tag" onClick={begin}>Desplegar el decreto</button>{checkpoint > 0 && <small>Las inscripciones anteriores quedaron guardadas.</small>}</div>}
    {state.status === "playing" && <div key={state.revision}>{state.stage === 0 ? <SymbolPhase puzzle={puzzle} progress={state.marks} onCorrect={correct} onWrong={wrong} /> : state.stage === 1 ? <SealPhase puzzle={puzzle} onCorrect={correct} onWrong={wrong} /> : <PhrasePhase puzzle={puzzle} onCorrect={correct} onWrong={wrong} />}</div>}
    {state.status === "checkpoint" && <div className="lantern-rest cipher-rest" role="status"><span aria-hidden="true">✧</span><h2>La tinta se ordena</h2><p>Queda otra inscripción bajo la cera real.</p><button type="button" className="paper-tag" onClick={() => { send({ type: "continue" }); playSound("paper"); say(level.id, "intro", "Leé despacio. Cada signo tiene su lugar y cada muesca su rumbo."); }}>Desplegar la siguiente hoja →</button></div>}
  </LevelFrame>;
}
