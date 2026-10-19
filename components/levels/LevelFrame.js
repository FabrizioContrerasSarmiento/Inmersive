"use client";

import Link from "next/link";
import { useNarrator } from "@/components/NarratorManager";

export default function LevelFrame({ level, session, children, onHint, canRequestHint = true, hint, instructions, layout, backdrop, compactDialogue = false }) {
  const { subtitle, unavailable } = useNarrator();
  return <section className={`level-chamber level-${level.id}`} data-layout={layout} data-stage={session.stage + 1} data-status={session.status} data-feedback={session.feedback} aria-labelledby="level-heading">
    {backdrop}
    {layout !== "flow" && children}
    <header className="level-inscription"><span className="folio">{level.regionLabel} · {level.phaseLabel || "Etapa"} {Math.min(session.stage + 1, level.phases)} de {level.phases}</span><h1 id="level-heading">{level.title}</h1></header>
    <div className="level-candles" role="img" aria-label={`${level.attempts - session.mistakes} de ${level.attempts} oportunidades en esta vigilia`}>
      {Array.from({ length: level.attempts }, (_, index) => <i key={index} data-lit={index >= session.mistakes} aria-hidden="true"><b /></i>)}
    </div>
    <div className="level-dialogue" data-compact={compactDialogue}>
      <p className="narrator-subtitle" aria-live="polite" aria-atomic="true">{subtitle}</p>
      {unavailable && <small>La voz no está disponible. El relato continúa en estos subtítulos.</small>}
      <div className="level-marginalia">
        <details><summary>Cómo alzar la linterna</summary><p>{instructions}</p></details>
        {session.status === "playing" && canRequestHint && <button onClick={onHint} aria-label="Pedir una pista al ogro">Un susurro…</button>}
      </div>
      {hint && hint !== subtitle && <p className="level-hint" role="status">{hint}</p>}
    </div>
    {layout === "flow" && <div className="level-body">{children}</div>}
  </section>;
}

export function LevelCompletion({ level, elapsed }) {
  return <div className="level-completion" role="status">
    <span className="completion-flourish" aria-hidden="true">❧</span>
    <h2>{level.reward}</h2><p>{level.completionCopy || "Una nueva huella queda escrita en el libro."}</p>
    <span className="visually-hidden">Tiempo de exploración: {elapsed} segundos.</span>
    <Link href="/mapa" className="ink-action" data-cursor="VIAJAR">Dejar el rastro en el mapa →</Link>
  </div>;
}
