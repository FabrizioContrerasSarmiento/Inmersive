"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { chapters, isChapterUnlocked } from "@/data/chapters";
import { useProgress } from "@/hooks/useProgress";
import AuthPanel from "@/components/AuthPanel";
import ChapterInteraction from "@/components/ChapterInteraction";
import { useNarrative } from "@/components/NarrativeRuntime";
import BookScene from "@/components/BookScene";
import RealmMap from "@/components/RealmMap";
import FinalScene from "@/components/FinalScene";

export default function Experience({ initialChapterId = null, view = "portada" }) {
  const { navigate, playSound } = useNarrative();
  const router = useRouter();
  const [authOpen, setAuthOpen] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [bookOpened, setBookOpened] = useState(false);
  const [leaf, setLeaf] = useState(0);
  const { authError, authLoading, authUser, continueAsGuest, discovered, discover, firebaseConfigured, ready, resetExperience, signInWithGoogle, startAtCover, submitEmail, syncState } = useProgress();
  const chapterIndex = chapters.findIndex((item) => item.id === initialChapterId);
  const chapter = chapters[chapterIndex];
  const currentView = chapter ? "chapter" : view;
  const complete = chapters.every((item) => discovered.has(item.clueId));
  const isDiscovered = chapter ? discovered.has(chapter.clueId) : false;
  const chapterUnlocked = isChapterUnlocked(chapterIndex, discovered);
  const blockedRoute = (currentView === "chapter" && !chapterUnlocked) || (currentView === "final" && !complete);
  const checkingCloud = firebaseConfigured && syncState === "connecting";
  const selected = chapters[leaf];
  const showStoryChrome = !["portada", "prologo", "mapa"].includes(currentView);

  useEffect(() => {
    if (ready && blockedRoute && !checkingCloud && !resetting) router.replace("/mapa");
  }, [blockedRoute, checkingCloud, ready, resetting, router]);

  function handleDiscover() {
    if (!chapter || isDiscovered || !chapterUnlocked) return;
    discover(chapter.clueId);
  }

  function turnCollection(direction) {
    setLeaf((current) => Math.max(0, Math.min(2, current + direction)));
    playSound("paper");
  }

  async function handleReset() {
    setResetting(true);
    setResetError("");
    try { await resetExperience(); router.replace("/prologo"); }
    catch { setResetError("No se pudo reiniciar el progreso guardado. Intentá nuevamente."); setResetting(false); }
  }

  if (!ready || blockedRoute || resetting) return <main className="loading" role="status">{blockedRoute && !resetting ? "El mapa guarda este camino…" : "La tinta despierta…"}</main>;

  return (
    <main className={`experience state-${currentView}`}>
      <div className="atmosphere" aria-hidden="true" />
      {showStoryChrome && <>
        <Link className="margin-link return-map" href={currentView === "mapa" ? "/" : "/mapa"}>{currentView === "mapa" ? "← Cerrar el atlas" : "← Volver al mapa"}</Link>
        <span className="save-mark" title={syncState === "cloud" ? "Progreso guardado en la nube" : "Progreso guardado en este dispositivo"}>{syncState === "cloud" ? "✧ Memoria del reino" : "◇ Memoria local"}</span>
        {firebaseConfigured && <button className="traveler-seal" onClick={() => setAuthOpen(true)} aria-label={`Registro de viajeros: ${authUser?.displayName || authUser?.email || "invitado"}`}>Tu sello</button>}
      </>}

      {currentView === "portada" && <section className="threshold" aria-label="Shrek: Las páginas perdidas">
        {!bookOpened && <h1 className="ambient-title">Shrek <span>Las páginas perdidas</span></h1>}
        <BookScene onOpened={setBookOpened} recoveredCount={chapters.filter((item) => discovered.has(item.clueId)).length} />
      </section>}

      {currentView === "prologo" && <BookScene reader startClosed={startAtCover} initialSpread={startAtCover ? 0 : 1} recoveredCount={chapters.filter((item) => discovered.has(item.clueId)).length} />}

      {currentView === "mapa" && <RealmMap discovered={discovered} />}

      {currentView === "chapter" && <ChapterInteraction key={chapter.id} chapter={chapter} discovered={isDiscovered} onDiscover={handleDiscover} />}

      {currentView === "coleccion" && <section className="manuscript collection-book" aria-label="Colección de páginas">
        <div className="binding" aria-hidden="true" />
        <div className="illuminated-leaf" aria-hidden="true"><span className="ornament">{discovered.has(selected.clueId) ? "✦" : "◇"}</span><span className="relic-glyph">{["❧", "§", "◈"][leaf]}</span><span className="ink-whisper">{discovered.has(selected.clueId) ? "La tinta ha vuelto" : "Aquí falta una voz"}</span></div>
        <div className="reading-leaf" key={selected.id}>
          <span className="folio">{selected.label} · Página {selected.number}</span><h1>{selected.clueLabel}</h1>
          <p className="story-line">{discovered.has(selected.clueId) ? selected.title : "Sólo queda la marca de una página arrancada."}</p>
          <Link className="ink-action" href="/mapa">{discovered.has(selected.clueId) ? "Volver al mapa" : "Buscar su rastro"} →</Link>
          <div className="page-turns"><button disabled={leaf === 0} onClick={() => turnCollection(-1)} aria-label="Página anterior">←</button><span>{leaf + 1} / 3</span><button disabled={leaf === 2} onClick={() => turnCollection(1)} aria-label="Página siguiente">→</button></div>
          {complete && <Link className="ink-action" href="/final">Romper el sello del final →</Link>}
          <details className="colophon"><summary>Notas al margen</summary><p>Experiencia académica · UMAI. Inspirada en Shrek, DreamWorks Animation. Relato y gráficos propios.</p><button onClick={handleReset} disabled={resetting}>{resetting ? "Borrando…" : "Borrar las huellas del viaje"}</button></details>
          {resetError && <p role="alert">{resetError}</p>}
        </div>
      </section>}

      {currentView === "final" && <FinalScene onRestart={handleReset} resetting={resetting} resetError={resetError} />}
      {authOpen && <AuthPanel authError={authError} authLoading={authLoading} onClose={() => setAuthOpen(false)} onContinueAsGuest={continueAsGuest} onGoogle={signInWithGoogle} onSubmitEmail={submitEmail} user={authUser} />}
    </main>
  );
}
