"use client";

import { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { quizMovieById, quizMovies } from "@/data/quizMovies";
import { useQuizProgress } from "@/hooks/useQuizProgress";
import { movieQuizSummary, quizSummary } from "@/lib/quizProgress";
import { persistenceText } from "@/lib/persistenceStatus";
import UniverseFallback from "@/components/universe/UniverseFallback";
import UniverseQuiz from "@/components/universe/UniverseQuiz";
import UniverseScoreboard from "@/components/universe/UniverseScoreboard";

const UniverseWorld = dynamic(() => import("@/components/universe/UniverseWorld"), {
  ssr: false,
  loading: () => <div className="universe-world-loading" role="status"><span />Preparando el mundo encantado…</div>,
});

export default function UniverseExperience() {
  const {
    answerQuestion,
    beginMovie,
    firebaseConfigured,
    progress,
    ready,
    restartMovie,
    retrySync,
    storageAvailable,
    syncState,
  } = useQuizProgress();
  const [activeMovieId, setActiveMovieId] = useState(null);
  const [fallback2d, setFallback2d] = useState(false);
  const [worldKey, setWorldKey] = useState(0);
  const summary = useMemo(() => quizSummary(progress), [progress]);
  const posterStates = useMemo(() => Object.fromEntries(quizMovies.map((movie) => [
    movie.id,
    movieQuizSummary(progress[movie.id], movie.id),
  ])), [progress]);
  const activeMovie = activeMovieId ? quizMovieById[activeMovieId] : null;
  const closeMovie = useCallback(() => setActiveMovieId(null), []);

  function openMovie(movieId) {
    beginMovie(movieId);
    setActiveMovieId(movieId);
  }

  if (!ready) return <main className="universe-shell universe-initial-loading" role="status">Abriendo el archivo del universo…</main>;

  return <main className="universe-shell">
    <header className="universe-header">
      <Link href="/mapa" className="universe-back">← Volver al mapa</Link>
      <div>
        <p className="kicker">ARCHIVO ENCANTADO</p>
        <h1>Universo Shrek</h1>
      </div>
      <span className="universe-save" data-state={syncState} role="status">
        {persistenceText(syncState, firebaseConfigured, "respuestas")}
      </span>
    </header>

    <section className="universe-stage" aria-label="Mundo tridimensional del Universo Shrek">
      {fallback2d ? <UniverseFallback posterStates={posterStates} onSelectMovie={openMovie} /> : <UniverseWorld
        key={worldKey}
        activeQuiz={Boolean(activeMovie)}
        onModelError={() => setFallback2d(true)}
        onSelectMovie={openMovie}
        onWebGLUnavailable={() => setFallback2d(true)}
        posterStates={posterStates}
      />}
      <p className="universe-instructions">Arrastrá para orbitar · Pellizcá o usá la rueda para acercarte · Elegí un póster</p>
    </section>

    <UniverseScoreboard summary={summary} posterStates={posterStates} onSelectMovie={openMovie} />

    {!storageAvailable && <p className="universe-storage-warning" role="status">El navegador no permite guardar aquí. Mantené esta pestaña abierta para conservar tus respuestas.</p>}
    {syncState === "error" && <button type="button" className="universe-retry-sync" onClick={retrySync}>Reintentar sincronización</button>}
    {fallback2d && <button type="button" className="universe-retry-world" onClick={() => { setFallback2d(false); setWorldKey((value) => value + 1); }}>Reintentar mundo 3D</button>}

    {!activeMovie && summary.title && <section className="universe-completion" role="status">
      <small>30 DE 30 RESPONDIDAS</small>
      <strong>{summary.title}</strong>
      <p>Acertaste {summary.correct} y aprendiste de cada rincón del reino.</p>
    </section>}

    <details className="universe-credits">
      <summary>Créditos y fuentes</summary>
      <p>Modelo “Fountain of Benzaiten and World Women Statues” por STUDIO DUCKBILL, licencia CC BY-NC-ND 4.0.</p>
      <a href="https://sketchfab.com/3d-models/fountain-of-benzaiten-and-world-women-statues-a7ac1df917a34cf8b8a24c95878fc0c3" target="_blank" rel="noreferrer">Ver modelo y licencia en Sketchfab</a>
      <p>Preguntas verificadas con las fichas oficiales de DreamWorks de cada película.</p>
    </details>

    {activeMovie && <UniverseQuiz
      movie={activeMovie}
      onAnswer={(questionId, optionId) => answerQuestion(activeMovie.id, questionId, optionId)}
      onClose={closeMovie}
      onRestart={() => restartMovie(activeMovie.id)}
      overallSummary={summary}
      progress={progress[activeMovie.id]}
    />}
  </main>;
}
