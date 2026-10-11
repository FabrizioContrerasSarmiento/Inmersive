"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import ChapterScene from "@/components/ChapterScene";
import RewardFeedback from "@/components/RewardFeedback";
import { useNarrative } from "@/components/NarrativeRuntime";
import { SYMBOLS } from "@/lib/chapterWorlds";

const symbolNames = { sol: "Sol", corona: "Corona", llave: "Llave" };
const symbolGlyphs = { sol: "☼", corona: "♛", llave: "⚿" };

export default function ChapterInteraction({ chapter, discovered, onDiscover }) {
  const [state, setState] = useState({ solved: discovered, symbolCount: discovered ? 3 : 0, angle: discovered ? 2 : -3, feedback: "" });
  const [reward, setReward] = useState(false);
  const current = useRef(state);
  const onFound = useRef(onDiscover);
  const delayed = useRef(null);
  const errorReset = useRef(null);
  const inscription = useRef(null);
  const { playSound } = useNarrative();
  useEffect(() => { onFound.current = onDiscover; }, [onDiscover]);
  useEffect(() => () => { delayed.current?.kill(); errorReset.current?.kill(); }, []);
  useEffect(() => {
    if (!discovered || current.current.solved) return;
    const update = { ...current.current, solved: true, symbolCount: 3, angle: 2 };
    current.current = update;
    queueMicrotask(() => setState(update));
  }, [discovered]);

  const act = useCallback((action) => {
    if (current.current.solved) return;
    const next = { ...current.current, feedback: "" };
    if (chapter.id === "pantano" && action === "examine") next.solved = true;
    if (chapter.id === "duloc" && SYMBOLS.includes(action)) {
      errorReset.current?.kill();
      if (action === SYMBOLS[next.symbolCount]) {
        next.symbolCount += 1;
        next.solved = next.symbolCount === 3;
        playSound("seal");
      } else {
        next.symbolCount = 0;
        next.feedback = "error";
        playSound("error");
        errorReset.current = gsap.delayedCall(.75, () => {
          current.current = { ...current.current, feedback: "" };
          setState(current.current);
        });
      }
    }
    if (chapter.id === "castillo" && ["left", "right"].includes(action)) {
      next.angle = Math.max(-5, Math.min(5, next.angle + (action === "right" ? 1 : -1)));
      next.solved = next.angle === 2;
      playSound("seal");
    }
    current.current = next;
    setState(next);
    if (next.solved) {
      playSound("magic");
      // Persist immediately so leaving during the celebration never loses a page.
      onFound.current();
      delayed.current = gsap.delayedCall(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : .7, () => {
        playSound("success");
        setReward(true);
      });
    }
  }, [chapter.id, playSound]);

  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(inscription.current, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1, delay: .25, clearProps: "transform,opacity" });
    });
    return () => media.revert();
  }, []);

  return <section className={`chapter-chamber chamber-${chapter.id}`} aria-labelledby="chapter-heading">
    <ChapterScene chapterId={chapter.id} state={state} onAction={act} />
    <div className="chapter-inscription" ref={inscription}><span className="folio">Página {chapter.number}</span><h1 id="chapter-heading">{chapter.label}</h1></div>
    <div className="puzzle-parchment" data-solved={state.solved}>
      <p className="puzzle-message" role="status" aria-live="polite">{state.solved ? `${chapter.clueLabel}. La página vuelve al libro.` : state.feedback === "error" ? "El sello se resiste. Volvé a empezar por el sol." : chapter.id === "duloc" ? `El sol ilumina la corona; la corona guarda la llave. ${state.symbolCount} de 3 sellos.` : chapter.id === "castillo" ? `Llevá el reflejo a la marca de 20°. Ahora: ${state.angle * 10}°.` : "Bajo sus capas duerme una página. Tocá la cebolla para despertarla."}</p>
      <div className="puzzle-controls">
        {chapter.id === "pantano" && <button className="paper-tag" data-cursor="EXAMINAR" onClick={() => act("examine")} disabled={state.solved}>Examinar la cebolla</button>}
        {chapter.id === "duloc" && <div className="symbol-controls" role="group" aria-label="Mecanismo real: presioná Sol, Corona y Llave, en ese orden">
          {["llave", "sol", "corona"].map((symbol) => <button key={symbol} className="symbol-seal" onClick={() => act(symbol)} disabled={state.solved} data-cursor="EXAMINAR" aria-label={symbolNames[symbol]} aria-pressed={SYMBOLS.slice(0, state.symbolCount).includes(symbol)}><span aria-hidden="true">{symbolGlyphs[symbol]}</span>{symbolNames[symbol]}</button>)}
        </div>}
        {chapter.id === "castillo" && <div className="mirror-controls" role="group" aria-label="Orientación del espejo, pasos de diez grados"><button className="paper-tag" onClick={() => act("left")} disabled={state.solved || state.angle === -5} aria-label="Girar espejo a la izquierda">← Girar</button><span aria-hidden="true">{state.angle * 10}° / 20°</span><button className="paper-tag" onClick={() => act("right")} disabled={state.solved || state.angle === 5} aria-label="Girar espejo a la derecha">Girar →</button></div>}
        {state.solved && <Link className="ink-action next-trace" data-cursor="VIAJAR" href={chapter.id === "castillo" ? "/final" : "/mapa"}>{chapter.id === "castillo" ? "El último sello se abre" : "Seguir la tinta del mapa"} →</Link>}
      </div>
    </div>
    <details className="field-note"><summary>Leer la inscripción</summary><p>{chapter.copy}</p><p>{chapter.instruction}</p></details>
    {reward && <RewardFeedback clue={chapter.clueLabel} onFinished={() => setReward(false)} />}
  </section>;
}
