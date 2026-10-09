"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { chapters } from "@/data/chapters";
import { useProgress } from "@/hooks/useProgress";
import AuthPanel from "@/components/AuthPanel";
import ThreeArtifact from "@/components/ThreeArtifact";
import BookScene from "@/components/BookScene";
import RealmMap from "@/components/RealmMap";

const passages = [
  ["El libro roto", "Anoche, tres páginas escaparon del Libro de los Cuentos. Con ellas desapareció el final del reino."],
  ["La tinta recuerda", "Una cebolla, un decreto y un espejo guardan sus palabras. El mapa conserva el primer rastro, entre las raíces del pantano."],
  ["Tu lugar en el cuento", "Recuperá cada página. Dejá que el mapa te muestre el siguiente camino. Al reunirlas, el final volverá a abrirse."],
];

export default function Experience({ initialChapterId = null, view = "portada" }) {
  const router = useRouter();
  const [flash, setFlash] = useState(false);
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
  const chapterUnlocked = chapterIndex <= 0 || isDiscovered || discovered.has(chapters[chapterIndex - 1].clueId);
  const selected = chapters[leaf];

  useEffect(() => {
    if (!flash) return;
    const timeout = window.setTimeout(() => setFlash(false), 650);
    return () => window.clearTimeout(timeout);
  }, [flash]);

  function handleDiscover() {
    if (!chapter || isDiscovered || !chapterUnlocked) return;
    discover(chapter.clueId);
    setFlash(true);
  }

  async function handleReset() {
    setResetting(true);
    setResetError("");
    try { await reset(); router.push("/mapa"); }
    catch { setResetError("Las huellas locales se borraron. El guardado remoto no pudo actualizarse; intentá nuevamente."); }
    finally { setResetting(false); }
  }

  if (!ready) return <main className="loading" role="status">La tinta despierta…</main>;

  return (
    <main className={`experience state-${currentView} ${flash ? "is-flashing" : ""}`}>
      <div className="atmosphere" aria-hidden="true" />
      {currentView !== "portada" && <>
        <Link className="margin-link return-map" href={currentView === "mapa" ? "/" : "/mapa"}>{currentView === "mapa" ? "← Cerrar el atlas" : "← Volver al mapa"}</Link>
        <Link className="page-seals" href="/coleccion" aria-label={`Colección: ${chapters.filter((item) => discovered.has(item.clueId)).length} de 3 páginas recuperadas`}>
          {chapters.map((item) => <span key={item.id} className={discovered.has(item.clueId) ? "recovered" : ""} aria-hidden="true">{item.number}</span>)}
        </Link>
        <span className="save-mark" title={syncState === "cloud" ? "Progreso guardado en la nube" : "Progreso guardado en este dispositivo"}>{syncState === "cloud" ? "✧ Memoria del reino" : "◇ Memoria local"}</span>
        {firebaseConfigured && <button className="traveler-seal" onClick={() => setAuthOpen(true)} aria-label={`Registro de viajeros: ${authUser?.displayName || authUser?.email || "invitado"}`}>Tu sello</button>}
      </>}

      {currentView === "portada" && <section className="threshold" aria-labelledby="book-title">
        <h1 id="book-title" className="ambient-title">Shrek <span>Las páginas perdidas</span></h1>
        <BookScene onOpened={setBookOpened} />
        {bookOpened && <Link className="page-bookmark" href="/prologo">Entrar al prólogo <span aria-hidden="true">↗</span></Link>}
      </section>}

      {currentView === "prologo" && <section className="manuscript prologue" aria-label="Prólogo">
        <div className="binding" aria-hidden="true" />
        <div className="illuminated-leaf" aria-hidden="true"><span className="ornament">✦</span><span className="initial-letter">{["É", "T", "V"][leaf]}</span><span className="ink-whisper">Había una vez…</span><span className="torn-edge" /></div>
        <div className="reading-leaf" key={leaf}>
          <span className="folio">Prólogo · {leaf + 1} / 3</span>
          <h1>{passages[leaf][0]}</h1><p className="story-line">{passages[leaf][1]}</p>
          <div className="page-turns">{leaf > 0 && <button onClick={() => setLeaf(leaf - 1)} aria-label="Página anterior">←</button>}{leaf < 2 ? <button onClick={() => setLeaf(leaf + 1)}>Pasar la página →</button> : <Link href="/mapa">Desplegar el mapa →</Link>}</div>
          <span className="page-number" aria-hidden="true">{["i", "ii", "iii"][leaf]}</span>
        </div>
      </section>}

      {currentView === "mapa" && <RealmMap discovered={discovered} />}

      {currentView === "chapter" && (chapterUnlocked ? <section className={`chapter-chamber chamber-${chapter.id}`} style={{ "--signal": chapter.color }}>
        <div className="chapter-inscription"><span className="folio">{chapter.label} · Página {chapter.number}</span><h1>{chapter.title}</h1></div>
        <div className="artifact-world"><ThreeArtifact key={chapter.id} chapter={chapter} discovered={isDiscovered} onDiscover={handleDiscover} /></div>
        <div className="artifact-whisper" aria-live="polite"><p>{isDiscovered ? `${chapter.clueLabel}. Sus palabras vuelven al libro.` : `Una ${chapter.id === "pantano" ? "cebolla guarda un secreto" : chapter.id === "duloc" ? "orden real oculta una voz" : "grieta revela otro destino"}.`}</p>{isDiscovered ? <Link className="ink-action" href="/mapa">El mapa revela un camino →</Link> : <button className="paper-tag" onClick={handleDiscover}>Recuperar página</button>}</div>
        <details className="field-note"><summary>Leer la inscripción</summary><p>{chapter.copy}</p></details>
      </section> : <section className="sealed-leaf"><span className="wax-seal" aria-hidden="true">×</span><span className="folio">{chapter.label}</span><h1>El camino aún no tiene tinta.</h1><p>Recuperá {chapters[chapterIndex - 1].clueLabel.toLowerCase()} para revelar este destino.</p><Link className="ink-action" href="/mapa">Consultar el mapa →</Link></section>)}

      {currentView === "coleccion" && <section className="manuscript collection-book" aria-label="Colección de páginas">
        <div className="binding" aria-hidden="true" />
        <div className="illuminated-leaf" aria-hidden="true"><span className="ornament">{discovered.has(selected.clueId) ? "✦" : "◇"}</span><span className="relic-glyph">{["❧", "§", "◈"][leaf]}</span><span className="ink-whisper">{discovered.has(selected.clueId) ? "La tinta ha vuelto" : "Aquí falta una voz"}</span></div>
        <div className="reading-leaf" key={selected.id}>
          <span className="folio">{selected.label} · Página {selected.number}</span><h1>{selected.clueLabel}</h1>
          <p className="story-line">{discovered.has(selected.clueId) ? selected.title : "Sólo queda la marca de una página arrancada."}</p>
          <Link className="ink-action" href={discovered.has(selected.clueId) ? `/archivo/${selected.id}` : "/mapa"}>{discovered.has(selected.clueId) ? "Volver al recuerdo" : "Buscar su rastro"} →</Link>
          <div className="page-turns"><button disabled={leaf === 0} onClick={() => setLeaf(leaf - 1)} aria-label="Página anterior">←</button><span>{leaf + 1} / 3</span><button disabled={leaf === 2} onClick={() => setLeaf(leaf + 1)} aria-label="Página siguiente">→</button></div>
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
