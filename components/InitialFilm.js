"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FilmFragment from "@/components/FilmFragment";
import { useNarrative } from "@/components/NarrativeRuntime";
import { initialFilmFragment } from "@/data/filmFragments";
import { useProgress } from "@/hooks/useProgress";

export default function InitialFilm() {
  const router = useRouter();
  const { navigate } = useNarrative();
  const { initialFilmSeen, ready, rememberInitialFilm } = useProgress();
  const [completedHere, setCompletedHere] = useState(false);

  useEffect(() => {
    if (ready && initialFilmSeen && !completedHere) router.replace("/mapa");
  }, [completedHere, initialFilmSeen, ready, router]);

  const finishFilm = useCallback(() => {
    setCompletedHere(true);
    rememberInitialFilm();
  }, [rememberInitialFilm]);

  const leaveFilm = useCallback((destination) => {
    rememberInitialFilm();
    navigate(destination);
  }, [navigate, rememberInitialFilm]);

  if (!ready || (initialFilmSeen && !completedHere)) return <main className="loading" role="status">Preparando el primer fragmento…</main>;

  return <main className="initial-film-shell">
    <FilmFragment
      fragment={initialFilmFragment}
      continueTo="/mapa"
      onComplete={finishFilm}
      onNavigate={leaveFilm}
      title="Antes de comenzar"
      completionTitle="Esto es solo el comienzo…"
      completionMessage="Completá los desafíos para descubrir cómo continúa la historia."
      continueLabel="Comenzar la aventura"
      skipLabel="Omitir y comenzar la aventura"
    />
  </main>;
}
