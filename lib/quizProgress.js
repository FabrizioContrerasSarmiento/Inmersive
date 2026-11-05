import { QUIZ_QUESTION_VERSION, QUIZ_SCHEMA_VERSION, quizMovieById, quizMovies } from "../data/quizMovies.js";

const ATTEMPT_ID_LIMIT = 80;

export function createQuizAttemptId(now = Date.now(), randomId) {
  const suffix = randomId || globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
  return `${now}-${suffix}`.slice(0, ATTEMPT_ID_LIMIT);
}

export function emptyMovieProgress(movieId) {
  return {
    schemaVersion: QUIZ_SCHEMA_VERSION,
    questionVersion: QUIZ_QUESTION_VERSION,
    movieId,
    attemptId: "",
    answers: {},
    status: "not-started",
    score: 0,
    bestScore: 0,
    revision: 0,
  };
}

export function scoreAnswers(movieId, answers = {}) {
  const movie = quizMovieById[movieId];
  if (!movie) return 0;
  return movie.questions.reduce((score, question) => score + Number(answers[question.id] === question.correctOptionId), 0);
}

export function normalizeMovieProgress(raw, movieId) {
  const movie = quizMovieById[movieId];
  if (!movie || !raw || typeof raw !== "object") return emptyMovieProgress(movieId);
  const answers = {};
  const sourceAnswers = raw.questionVersion === QUIZ_QUESTION_VERSION && raw.answers && typeof raw.answers === "object" ? raw.answers : {};
  movie.questions.forEach((question) => {
    const optionId = sourceAnswers[question.id];
    if (question.options.some((option) => option.id === optionId)) answers[question.id] = optionId;
  });
  const answered = Object.keys(answers).length;
  const attemptId = typeof raw.attemptId === "string" ? raw.attemptId.slice(0, ATTEMPT_ID_LIMIT) : "";
  const score = scoreAnswers(movieId, answers);
  return {
    schemaVersion: QUIZ_SCHEMA_VERSION,
    questionVersion: QUIZ_QUESTION_VERSION,
    movieId,
    attemptId: answered || attemptId ? attemptId : "",
    answers,
    status: answered === movie.questions.length ? "completed" : answered || attemptId ? "in-progress" : "not-started",
    score,
    bestScore: Math.max(score, Math.max(0, Math.min(movie.questions.length, Number.isInteger(raw.bestScore) ? raw.bestScore : 0))),
    revision: Math.max(0, Number.isInteger(raw.revision) ? raw.revision : 0),
  };
}

export function beginMovieAttempt(progress, createId = createQuizAttemptId) {
  const current = normalizeMovieProgress(progress, progress.movieId);
  if (current.attemptId) return current;
  return { ...current, attemptId: createId(), status: "in-progress", revision: current.revision + 1 };
}

export function answerMovieQuestion(progress, questionId, optionId, createId = createQuizAttemptId) {
  const movie = quizMovieById[progress.movieId];
  const question = movie?.questions.find((candidate) => candidate.id === questionId);
  if (!question || progress.answers?.[questionId] || !question.options.some((option) => option.id === optionId)) return progress;
  const current = beginMovieAttempt(progress, createId);
  const answers = { ...current.answers, [questionId]: optionId };
  const score = scoreAnswers(current.movieId, answers);
  return {
    ...current,
    answers,
    score,
    bestScore: Math.max(current.bestScore, score),
    status: Object.keys(answers).length === movie.questions.length ? "completed" : "in-progress",
    revision: current.revision + 1,
  };
}

export function restartMovieAttempt(progress, createId = createQuizAttemptId) {
  const current = normalizeMovieProgress(progress, progress.movieId);
  return {
    ...emptyMovieProgress(current.movieId),
    attemptId: createId(),
    status: "in-progress",
    bestScore: Math.max(current.bestScore, current.score),
    revision: current.revision + 1,
  };
}

export function emptyQuizProgress() {
  return Object.fromEntries(quizMovies.map((movie) => [movie.id, emptyMovieProgress(movie.id)]));
}

export function normalizeQuizProgress(raw = {}) {
  return Object.fromEntries(quizMovies.map((movie) => [movie.id, normalizeMovieProgress(raw[movie.id], movie.id)]));
}

export function mergeTransferredQuizProgress(accountProgress, guestProgress) {
  const merged = {};
  quizMovies.forEach((movie) => {
    const account = normalizeMovieProgress(accountProgress?.[movie.id], movie.id);
    const guest = normalizeMovieProgress(guestProgress?.[movie.id], movie.id);
    const accountAnswered = Object.keys(account.answers).length;
    const guestAnswered = Object.keys(guest.answers).length;
    const guestIsFurther = guestAnswered > accountAnswered
      || (guestAnswered === accountAnswered && guest.score > account.score);
    const selected = guestIsFurther ? guest : account;
    const bestScore = Math.max(account.bestScore, guest.bestScore, selected.score);
    const changed = selected.attemptId !== account.attemptId
      || selected.revision !== account.revision
      || bestScore !== account.bestScore;
    merged[movie.id] = {
      ...selected,
      bestScore,
      revision: changed ? Math.max(account.revision, guest.revision) + 1 : account.revision,
    };
  });
  return merged;
}

export function movieQuizSummary(progress, movieId) {
  const normalized = normalizeMovieProgress(progress, movieId);
  const total = quizMovieById[movieId]?.questions.length || 0;
  const answered = Object.keys(normalized.answers).length;
  return {
    answered,
    correct: normalized.score,
    incorrect: answered - normalized.score,
    pending: total - answered,
    total,
    status: normalized.status,
  };
}

export function quizSummary(progressByMovie) {
  const movies = quizMovies.map((movie) => ({ movieId: movie.id, ...movieQuizSummary(progressByMovie?.[movie.id], movie.id) }));
  const summary = movies.reduce((total, movie) => ({
    answered: total.answered + movie.answered,
    correct: total.correct + movie.correct,
    incorrect: total.incorrect + movie.incorrect,
    pending: total.pending + movie.pending,
    total: total.total + movie.total,
  }), { answered: 0, correct: 0, incorrect: 0, pending: 0, total: 0 });
  return { ...summary, movies, title: summary.answered === summary.total ? quizKnowledgeTitle(summary.correct) : "" };
}

export function quizKnowledgeTitle(correct) {
  if (correct >= 27) return "Sabio de Muy Muy Lejano";
  if (correct >= 21) return "Cronista del reino";
  if (correct >= 11) return "Explorador del pantano";
  return "Curioso de Duloc";
}

export function quizProgressToDocument(progress) {
  const normalized = normalizeMovieProgress(progress, progress.movieId);
  const { schemaVersion, questionVersion, movieId, attemptId, answers, status, score, bestScore, revision } = normalized;
  return { schemaVersion, questionVersion, movieId, attemptId, answers, status, score, bestScore, revision };
}
