"use client";

import { quizMovieById } from "@/data/quizMovies";

const stateLabel = {
  "not-started": "Pendiente",
  "in-progress": "En curso",
  completed: "Completado",
};

export default function UniverseScoreboard({ onSelectMovie, posterStates, summary }) {
  const correctWidth = summary.total ? summary.correct / summary.total * 100 : 0;
  const incorrectWidth = summary.total ? summary.incorrect / summary.total * 100 : 0;
  return <aside className="universe-scoreboard" aria-labelledby="knowledge-title">
    <div className="universe-scoreboard-heading">
      <p className="kicker">MARCADOR PERSONAL</p>
      <h2 id="knowledge-title">Tu conocimiento del universo</h2>
    </div>
    <dl className="universe-totals">
      <div><dt>Respondidas</dt><dd>{summary.answered}/{summary.total}</dd></div>
      <div><dt>Correctas</dt><dd>{summary.correct}</dd></div>
      <div><dt>Incorrectas</dt><dd>{summary.incorrect}</dd></div>
      <div><dt>Pendientes</dt><dd>{summary.pending}</dd></div>
    </dl>
    <div className="universe-segmented" aria-label={`${summary.correct} correctas, ${summary.incorrect} incorrectas y ${summary.pending} pendientes`}>
      <span className="is-correct" style={{ width: `${correctWidth}%` }} />
      <span className="is-wrong" style={{ width: `${incorrectWidth}%` }} />
      <span className="is-pending" />
    </div>
    <nav aria-label="Elegir una película sin usar el mundo 3D">
      <ul className="universe-movie-menu">
        {summary.movies.map((movieSummary) => {
          const movie = quizMovieById[movieSummary.movieId];
          return <li key={movie.id} data-state={movieSummary.status}>
            <button type="button" onClick={() => onSelectMovie(movie.id)}>
              <span>{movie.title}</span>
              <small>{movieSummary.correct}/{movieSummary.total} · {stateLabel[movieSummary.status]}</small>
            </button>
          </li>;
        })}
      </ul>
    </nav>
  </aside>;
}
