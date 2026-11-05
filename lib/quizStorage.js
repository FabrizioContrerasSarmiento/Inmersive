import { quizMovies } from "../data/quizMovies.js";
import { emptyQuizProgress, normalizeMovieProgress } from "./quizProgress.js";

export const QUIZ_LOCAL_PREFIX = "shrek-quiz-progress-v1";
export const QUIZ_DEBUG_PREFIX = "shrek-quiz-debug-v1";

export const quizStorageKey = (uid, movieId) => `${QUIZ_LOCAL_PREFIX}:${uid}:${movieId}`;
export const quizDebugStorageKey = (movieId) => `${QUIZ_DEBUG_PREFIX}:${movieId}`;

export function readQuizProgress(storage, uid, debug = false) {
  const progress = emptyQuizProgress();
  quizMovies.forEach((movie) => {
    const key = debug ? quizDebugStorageKey(movie.id) : quizStorageKey(uid, movie.id);
    try { progress[movie.id] = normalizeMovieProgress(JSON.parse(storage.getItem(key) || "null"), movie.id); }
    catch { progress[movie.id] = normalizeMovieProgress(null, movie.id); }
  });
  return progress;
}

export function writeMovieQuizProgress(storage, uid, progress, debug = false) {
  const normalized = normalizeMovieProgress(progress, progress.movieId);
  const key = debug ? quizDebugStorageKey(normalized.movieId) : quizStorageKey(uid, normalized.movieId);
  storage.setItem(key, JSON.stringify(normalized));
  return normalized;
}
