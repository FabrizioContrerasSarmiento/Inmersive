"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { chapters } from "@/data/chapters";
import { useProgress } from "@/hooks/useProgress";
import { useAuth } from "@/components/AuthProvider";
import AuthPanel from "@/components/AuthPanel";
import RewardParchment from "@/components/levels/RewardParchment";
import { levelById } from "@/data/levels";
import { useNarrative } from "@/components/NarrativeRuntime";
import BookScene from "@/components/BookScene";
import RealmMap from "@/components/RealmMap";
import FinalScene from "@/components/FinalScene";
import { narrativePages } from "@/data/narrativePages";
import { preloadStoryModel } from "@/lib/storyModel";
import { DEBUG_UNLOCK_LEVELS } from "@/lib/debugMode";
import { filmContinuationDestination } from "@/data/filmFragments";

const loading = () => <p className="realm-loading" role="status">El reino despierta…</p>;
const FireflyLevel = dynamic(() => import("@/components/levels/FireflyLevel"), { loading });
const OnionLevel = dynamic(() => import("@/components/levels/OnionLevel"), { loading });
const ForestLevel = dynamic(() => import("@/components/levels/ForestLevel"), { loading });
const GuardLevel = dynamic(() => import("@/components/levels/GuardLevel"), { loading });
const RoyalCodeLevel = dynamic(() => import("@/components/levels/RoyalCodeLevel"), { loading });
const TowerLevel = dynamic(() => import("@/components/levels/TowerLevel"), { loading });
const MirrorLevel = dynamic(() => import("@/components/levels/MirrorLevel"), { loading });

export default function Experience({ initialChapterId = null, view = "portada" }) {
  const { playSound, navigate } = useNarrative();
  const router = useRouter();
  const [authOpen, setAuthOpen] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [bookOpened, setBookOpened] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [award, setAward] = useState(null);
  const completionRef = useRef(false);
  const [leaf, setLeaf] = useState(0);
  const { authError, cancelExistingAccount, clearAuthError, firebaseConfigured, linkGoogle, loading: authLoading, pendingExisting, ready: authReady, resetPassword, signOutAccount, submitEmail, user: authUser } = useAuth();
  const { confirmAccountMerge, discovered, dismissLegacyProgress, hasGuestProgress, hasPendingWrites, importLegacyProgress, initialFilmSeen, legacyProgressAvailable, mapCompletedLevels, canEnterLevel, adventureComplete, completeLevel, checkpoints, retrySync, saveCheckpoint, storageAvailable, ready, resetExperience, startAtCover, syncState } = useProgress();
  const level = levelById(initialChapterId);
  const currentView = level ? "chapter" : view;
  const complete = adventureComplete;
  const blockedRoute = (currentView === "chapter" && !canEnterLevel(level.id) && !celebrating) || (currentView === "final" && !complete);
  const checkingCloud = !DEBUG_UNLOCK_LEVELS && firebaseConfigured && (!authReady || syncState === "connecting");
  const selected = chapters[leaf];
  const showStoryChrome = !["portada", "prologo", "mapa"].includes(currentView);
  const closeAuth = useCallback(() => {
    cancelExistingAccount();
    clearAuthError();
    setAuthOpen(false);
  }, [cancelExistingAccount, clearAuthError]);
  const openAuth = useCallback(() => { clearAuthError(); setAuthOpen(true); }, [clearAuthError]);

  useEffect(() => {
    if (ready && blockedRoute && !checkingCloud && !resetting) router.replace("/mapa");
  }, [blockedRoute, checkingCloud, ready, resetting, router]);

  useEffect(() => {
    if (!level || !ready || blockedRoute) return;
    const page = narrativePages[level.id];
    const image = new window.Image(); image.src = page.image;
    void preloadStoryModel(page.model).catch(() => {});
  }, [level, ready, blockedRoute]);

  function handleLevelComplete(id) {
    if (completionRef.current || !level || level.id !== id || !canEnterLevel(id)) return;
    completionRef.current = true;
    setCelebrating(true);
    const result = completeLevel(id);
    if (result.completed) setAward({ levelId: id, continueTo: filmContinuationDestination(result.allLevelsCompleted) });
    else { completionRef.current = false; setCelebrating(false); }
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
      {DEBUG_UNLOCK_LEVELS && <span className="debug-test-mark" role="status">MODO DE PRUEBA</span>}
      {showStoryChrome && <>
        <Link className="margin-link return-map" href={currentView === "mapa" ? "/" : "/mapa"}>{currentView === "mapa" ? "← Cerrar el atlas" : "← Volver al mapa"}</Link>
        <span className="save-mark" title={DEBUG_UNLOCK_LEVELS ? "Esta prueba se guarda solo en esta pestaña" : syncState === "saved" ? "Progreso guardado en la nube" : syncState === "saving" ? "Guardando progreso" : "Progreso guardado en este dispositivo"}>{DEBUG_UNLOCK_LEVELS ? "◇ Prueba en esta pestaña" : syncState === "saved" ? "✧ Memoria del reino" : syncState === "saving" ? "✦ Guardando…" : "◇ Memoria local"}</span>
        {firebaseConfigured && <button className="traveler-seal" onClick={openAuth} aria-label={`Registro de viajeros: ${authUser?.displayName || authUser?.email || "invitado"}`}>Tu sello</button>}
      </>}

      {currentView === "portada" && <section className="threshold" aria-label="Shrek: Las páginas perdidas">
        {!bookOpened && <h1 className="ambient-title">Shrek <span>Las páginas perdidas</span></h1>}
        <BookScene onOpened={setBookOpened} recoveredCount={chapters.filter((item) => discovered.has(item.clueId)).length} />
      </section>}

      {currentView === "prologo" && <BookScene reader startClosed={startAtCover} initialSpread={startAtCover ? 0 : 1} mapDestination={initialFilmSeen ? "/mapa" : "/pelicula"} recoveredCount={chapters.filter((item) => discovered.has(item.clueId)).length} />}

      {currentView === "mapa" && <RealmMap
        accountName={authUser?.displayName || authUser?.email || "Viajero"}
        completedLevels={mapCompletedLevels}
        firebaseConfigured={firebaseConfigured}
        isAnonymous={!authUser || authUser.isAnonymous}
        legacyProgressAvailable={legacyProgressAvailable}
        onDismissLegacy={dismissLegacyProgress}
        onImportLegacy={importLegacyProgress}
        onOpenAccount={openAuth}
        onRetrySync={retrySync}
        syncState={syncState}
      />}

      {currentView === "chapter" && (() => {
        const Trial = { pantano: OnionLevel, bosque: ForestLevel, guardias: GuardLevel, duloc: RoyalCodeLevel, torre: TowerLevel, castillo: MirrorLevel }[level.id] || FireflyLevel;
        return <Trial key={level.id} level={level} checkpoint={checkpoints[level.id] || 0} onCheckpoint={saveCheckpoint} onComplete={handleLevelComplete} />;
      })()}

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
      {award && <RewardParchment levelId={award.levelId} continueTo={award.continueTo} onContinue={navigate} />}
      {!storageAvailable && <p className="storage-warning" role="status">El navegador no permite guardar aquí. Mantené esta pestaña abierta para conservar tu avance.</p>}
      {authOpen && <AuthPanel
        authError={authError}
        authLoading={authLoading}
        firebaseConfigured={firebaseConfigured}
        hasGuestProgress={hasGuestProgress}
        hasPendingWrites={hasPendingWrites}
        onCancelExisting={cancelExistingAccount}
        onClose={closeAuth}
        onConfirmExisting={confirmAccountMerge}
        onGoogle={linkGoogle}
        onResetPassword={resetPassword}
        onSignOut={signOutAccount}
        onSubmitEmail={submitEmail}
        pendingExisting={pendingExisting}
        user={authUser}
      />}
    </main>
  );
}
