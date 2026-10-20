"use client";

import { useRef, useState } from "react";
import { isCorrectRoyalPhrase, nextPhraseDirection, phraseDirections, phraseSymbols } from "@/lib/royalPhrase";

const symbolBySource = Object.fromEntries(phraseSymbols.map((symbol) => [symbol.sourceId, symbol]));
const symbolById = Object.fromEntries(phraseSymbols.map((symbol) => [symbol.symbolId, symbol]));

export default function RoyalPhrasePhase({ puzzle, onCorrect, onWrong }) {
  const slotsElement = useRef(null);
  const dragRef = useRef(null);
  const completedRef = useRef(false);
  const [drag, setDrag] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [note, setNote] = useState("La inscripción conserva el orden; cada muesca conserva su rumbo.");
  const [game, setGame] = useState(() => ({
    tray: Object.fromEntries(phraseSymbols.map(({ symbolId }) => [symbolId, "north"])),
    slots: [null, null, null],
  }));

  function rotate(symbolId) {
    setGame((current) => {
      const slotIndex = current.slots.findIndex((slot) => slot?.symbolId === symbolId);
      if (slotIndex >= 0) return {
        ...current,
        slots: current.slots.map((slot, index) => index === slotIndex
          ? { ...slot, direction: nextPhraseDirection(slot.direction) }
          : slot),
      };
      if (!current.tray[symbolId]) return current;
      return { ...current, tray: { ...current.tray, [symbolId]: nextPhraseDirection(current.tray[symbolId]) } };
    });
  }

  function place(index, symbolId = selectedId) {
    if (!symbolId) return;
    setGame((current) => {
      const direction = current.tray[symbolId];
      if (!direction) return current;
      const tray = { ...current.tray };
      delete tray[symbolId];
      const slots = [...current.slots];
      const displaced = slots[index];
      if (displaced) tray[displaced.symbolId] = displaced.direction;
      slots[index] = { symbolId, direction };
      return { tray, slots };
    });
    setSelectedId(null);
  }

  function remove(index) {
    setGame((current) => {
      const removed = current.slots[index];
      if (!removed) return current;
      const slots = [...current.slots];
      slots[index] = null;
      return { slots, tray: { ...current.tray, [removed.symbolId]: removed.direction } };
    });
  }

  function down(event, symbolId) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { symbolId, x: event.clientX, y: event.clientY };
    setDrag({ symbolId, dx: 0, dy: 0 });
  }

  function move(event) {
    const active = dragRef.current;
    if (active?.symbolId !== event.currentTarget.dataset.symbolId) return;
    setDrag({ symbolId: active.symbolId, dx: event.clientX - active.x, dy: event.clientY - active.y });
  }

  function up(event) {
    const active = dragRef.current;
    if (active?.symbolId !== event.currentTarget.dataset.symbolId) return;
    dragRef.current = null;
    setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const target = [...(slotsElement.current?.querySelectorAll("[data-phrase-slot]") ?? [])].find((slot) => {
      const bounds = slot.getBoundingClientRect();
      return event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
    });
    if (target) place(Number(target.dataset.phraseSlot), active.symbolId);
    else setSelectedId(active.symbolId);
  }

  function cancel(event) {
    dragRef.current = null;
    setDrag(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function submit() {
    if (completedRef.current) return;
    if (game.slots.some((slot) => !slot)) {
      setNote("Faltan signos en la frase.");
      return;
    }
    if (isCorrectRoyalPhrase(game.slots)) {
      if (onCorrect()) completedRef.current = true;
      return;
    }
    onWrong();
    setNote("La frase no despierta. Revisá el orden y las muescas antes del próximo intento.");
  }

  return <div className="cipher-workspace cipher-workspace--phrase">
    <div className="cipher-verse"><span>La frase escondida</span><p>El recuerdo siguió al sol que se pone; el sendero buscó la primera luz; la corona veló bajo la estrella inmóvil.</p><small>Tres signos abren una sola frase</small></div>
    <div className="cipher-phrase" role="group" aria-label="Descifrar la frase del decreto">
      <p>LA ___ ABRE EL ___ AL ___</p>
      <div ref={slotsElement} className="cipher-phrase-slots">
        {game.slots.map((slot, index) => {
          const symbol = slot && symbolById[slot.symbolId];
          const direction = slot && phraseDirections[slot.direction];
          return <div key={index} className="cipher-phrase-slot" data-phrase-slot={index} data-symbol-id={slot?.symbolId ?? ""} data-direction={slot?.direction ?? ""}>
            <button type="button" className="cipher-phrase-place" onClick={() => place(index)} aria-label={slot ? `Casillero ${index + 1}: ${symbol.name}, dirección ${direction.label}. Seleccioná otro signo para reemplazarlo.` : `Casillero ${index + 1} vacío. Seleccioná un signo para colocarlo.`}>
              <span className={slot ? "cipher-phrase-placed" : "cipher-phrase-empty"} data-direction={slot?.direction ?? ""}>{symbol?.glyph ?? "◇"}{slot && <i aria-hidden="true" />}</span>
              {slot && <small className="cipher-phrase-choice">{symbol.name} — dirección: {direction.label} <span aria-hidden="true">{direction.arrow}</span></small>}
            </button>
            {slot && <div className="cipher-phrase-slot-actions">
              <button type="button" onClick={() => rotate(slot.symbolId)} aria-label={`Girar ${symbol.name} en el casillero ${index + 1}`}>↻</button>
              <button type="button" onClick={() => remove(index)} aria-label={`Retirar ${symbol.name} del casillero ${index + 1}`}>×</button>
            </div>}
          </div>;
        })}
      </div>
    </div>
    <div className="cipher-phrase-tray" role="group" aria-label="Signos para la frase">
      {puzzle.pieces.filter((piece) => game.tray[symbolBySource[piece.id].symbolId]).map((piece) => {
        const symbol = symbolBySource[piece.id];
        const direction = game.tray[symbol.symbolId];
        return <div key={symbol.symbolId} className="cipher-seal-seat">
          <>
            <button type="button" className="cipher-seal" data-symbol-id={symbol.symbolId} data-direction={direction} data-selected={selectedId === symbol.symbolId} style={{ "--drag-x": `${drag?.symbolId === symbol.symbolId ? drag.dx : 0}px`, "--drag-y": `${drag?.symbolId === symbol.symbolId ? drag.dy : 0}px` }} aria-label={`Seleccionar o arrastrar ${symbol.name}, dirección ${phraseDirections[direction].label}. Girar con R.`} onPointerDown={(event) => down(event, symbol.symbolId)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onClick={() => setSelectedId(symbol.symbolId)} onKeyDown={(event) => { if (event.key.toLowerCase() === "r") { event.preventDefault(); rotate(symbol.symbolId); } }}><span>{symbol.glyph}<i aria-hidden="true" /></span></button>
            <button type="button" className="cipher-turn" onClick={() => rotate(symbol.symbolId)} aria-label={`Girar ${symbol.name}`}>↻</button>
            <span className="cipher-phrase-label">{symbol.name}</span>
            <small className="cipher-phrase-tray-direction">{phraseDirections[direction].arrow} {phraseDirections[direction].label}</small>
          </>
        </div>;
      })}
    </div>
    <button type="button" className="paper-tag cipher-submit" onClick={submit}>Leer el decreto →</button>
    <p className="cipher-note" role="status">{note}</p>
  </div>;
}
