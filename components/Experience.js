"use client";

import { useState } from "react";
import Link from "next/link";
import { chapters, isChapterUnlocked } from "@/data/chapters";
import { useProgress } from "@/hooks/useProgress";
import AuthPanel from "@/components/AuthPanel";
import ChapterInteraction from "@/components/ChapterInteraction";
import Prologue from "@/components/Prologue";
import { useNarrative } from "@/components/NarrativeRuntime";
import BookScene from "@/components/BookScene";
import RealmMap from "@/components/RealmMap";

export default function Experience({ initialChapterId = null, view = "portada" }) {
  const { navigate, playSound } = useNarrative();
  const [authOpen, setAuthOpen] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [bookOpened, setBookOpened] = useState(false);
  const [leaf, setLeaf] = useState(0);
  const { authError, authLoading, authUser, continueAsGuest, discovered, discover, firebaseConfigured, ready, reset, signInWithGoogle, submitEmail, syncState } = useProgress();
  const chapterIndex = chapters.findIndex((item) => item.id === initialChapterId);
  const chapter = chapters[chapterIndex];
  const currentView = chapter ? "chapter" : view;
  const complete = chapters.every((item) => discovered.has(item.clueId));
  const isDiscovered = chapter ? discovered.has(chapter.clueId) : false;
  const chapterUnlocked = isChapterUnlocked(chapterIndex, discovered);
  const selected = chapters[leaf];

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
    try { await reset(); navigate("/mapa"); }
    catch { setResetError("Las huellas locales se borraron. El guardado remoto no pudo actualizarse; intentá nuevamente."); }
    finally { setResetting(false); }
  }

  if (!ready) return <main className="loading" role="status">La tinta despierta…</main>;

  return (
    <main className={`experience state-${currentView}`}>
      <div className="atmosphere" aria-hidden="true" />
      {currentView !== "portada" && <>
        <Link className="margin-link return-map" href={currentView === "mapa" ? "/" : "/mapa"}>{currentView === "mapa" ? "← Cerrar el atlas" : "← Volver al mapa"}</Link>
        <Link className="page-seals" data-cursor="EXAMINAR" href="/coleccion" aria-label={`Colección: ${chapters.filter((item) => discovered.has(item.clueId)).length} de 3 páginas recuperadas`}>
          {chapters.map((item) => <span key={item.id} className={discovered.has(item.clueId) ? "recovered" : ""} aria-hidden="true">{item.number}</span>)}
        </Link>
        <span className="save-mark" title={syncState === "cloud" ? "Progreso guardado en la nube" : "Progreso guardado en este dispositivo"}>{syncState === "cloud" ? "✧ Memoria del reino" : "◇ Memoria local"}</span>
        {firebaseConfigured && <button className="traveler-seal" onClick={() => setAuthOpen(true)} aria-label={`Registro de viajeros: ${authUser?.displayName || authUser?.email || "invitado"}`}>Tu sello</button>}
      </>}

      {currentView === "portada" && <section className="threshold" aria-labelledby="book-title">
        <h1 id="book-title" className="ambient-title">Shrek <span>Las páginas perdidas</span></h1>
        <BookScene onOpened={setBookOpened} recoveredCount={chapters.filter((item) => discovered.has(item.clueId)).length} />
        {bookOpened && <Link className="page-bookmark" data-cursor="VIAJAR" href="/prologo">Entrar al prólogo <span aria-hidden="true">→</span></Link>}
      </section>}

      {currentView === "prologo" && <Prologue />}

      {currentView === "mapa" && <RealmMap discovered={discovered} />}

      {currentView === "chapter" && (chapterUnlocked ? <ChapterInteraction key={chapter.id} chapter={chapter} discovered={isDiscovered} onDiscover={handleDiscover} /> : <section className="sealed-leaf"><span className="wax-seal" aria-hidden="true">×</span><span className="folio">{chapter.label}</span><h1>El camino aún no tiene tinta.</h1><p>Recuperá {chapters[chapterIndex - 1].clueLabel.toLowerCase()} para revelar este destino.</p><Link className="ink-action" href="/mapa">Consultar el mapa →</Link></section>)}

      {currentView === "coleccion" && <section className="manuscript collection-book" aria-label="Colección de páginas">
        <div className="binding" aria-hidden="true" />
        <div className="illuminated-leaf" aria-hidden="true"><span className="ornament">{discovered.has(selected.clueId) ? "✦" : "◇"}</span><span className="relic-glyph">{["❧", "§", "◈"][leaf]}</span><span className="ink-whisper">{discovered.has(selected.clueId) ? "La tinta ha vuelto" : "Aquí falta una voz"}</span></div>
        <div className="reading-leaf" key={selected.id}>
          <span className="folio">{selected.label} · Página {selected.number}</span><h1>{selected.clueLabel}</h1>
          <p className="story-line">{discovered.has(selected.clueId) ? selected.title : "Sólo queda la marca de una página arrancada."}</p>
          <Link className="ink-action" href={discovered.has(selected.clueId) ? `/archivo/${selected.id}` : "/mapa"}>{discovered.has(selected.clueId) ? "Volver al recuerdo" : "Buscar su rastro"} →</Link>
          <div className="page-turns"><button disabled={leaf === 0} onClick={() => turnCollection(-1)} aria-label="Página anterior">←</button><span>{leaf + 1} / 3</span><button disabled={leaf === 2} onClick={() => turnCollection(1)} aria-label="Página siguiente">→</button></div>
          {complete && <Link className="ink-action" href="/final">Romper el sello del final →</Link>}
          <details className="colophon"><summary>Notas al margen</summary><p>Experiencia académica · UMAI. Inspirada en Shrek, DreamWorks Animation. Relato y gráficos propios.</p><button onClick={handleReset} disabled={resetting}>{resetting ? "Borrando…" : "Borrar las huellas del viaje"}</button></details>
          {resetError && <p role="alert">{resetError}</p>}
        </div>
      </section>}

      {currentView === "final" && <section className="sealed-leaf ending">
        <span className={`wax-seal ${complete ? "broken" : ""}`} aria-hidden="true">{complete ? "✦" : "×"}</span><span className="folio">{complete ? "Epílogo" : "El último sello"}</span>
        <h1>{complete ? "Ningún cuento tiene una sola voz." : "Todavía faltan palabras."}</h1>
        <p>{complete ? "Las tres páginas regresaron. Y quienes habían vivido al margen encontraron espacio para contar su propia historia." : "Tres páginas abren este sello. El mapa todavía guarda sus rastros."}</p>
        {complete && <p className="last-line">El final conocido puede restaurarse. Otro aún puede escribirse.</p>}
        <Link className="ink-action" href={complete ? "/coleccion" : "/mapa"}>{complete ? "Volver a las páginas" : "Seguir los rastros"} →</Link>
      </section>}
      {authOpen && <AuthPanel authError={authError} authLoading={authLoading} onClose={() => setAuthOpen(false)} onContinueAsGuest={continueAsGuest} onGoogle={signInWithGoogle} onSubmitEmail={submitEmail} user={authUser} />}
    </main>
  );
}
