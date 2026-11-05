"use client";

import Image from "next/image";
import { quizMovies } from "@/data/quizMovies";

const statusText = (state) => state.status === "completed"
  ? `Completado · ${state.correct}/5`
  : state.status === "in-progress"
    ? `En curso · ${state.answered}/5`
    : "Sin comenzar";

export default function UniverseFallback({ onSelectMovie, posterStates }) {
  return <section className="universe-fallback" aria-labelledby="fallback-title">
    <div>
      <small>VERSIÓN ACCESIBLE 2D</small>
      <h2 id="fallback-title">Las películas del reino</h2>
      <p>El mundo 3D no pudo iniciarse, pero todos los quizzes siguen funcionando.</p>
    </div>
    <ul>
      {quizMovies.map((movie) => <li key={movie.id} data-state={posterStates[movie.id].status}>
        <button type="button" onClick={() => onSelectMovie(movie.id)}>
          {/* unoptimized conserva la ruta y permite detectar el WebP contenido en Shrek1.jpg. */}
          <Image src={movie.poster} alt={`Póster de ${movie.title}`} width={400} height={Math.round(400 / movie.posterAspect)} unoptimized />
          <span><strong>{movie.title}</strong><small>{statusText(posterStates[movie.id])}</small></span>
        </button>
      </li>)}
    </ul>
  </section>;
}
