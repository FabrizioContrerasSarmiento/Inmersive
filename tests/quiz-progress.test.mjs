import test from "node:test";
import assert from "node:assert/strict";
import { quizMovies } from "../data/quizMovies.js";
import {
  answerMovieQuestion,
  emptyMovieProgress,
  emptyQuizProgress,
  beginMovieAttempt,
  mergeTransferredQuizProgress,
  movieQuizSummary,
  quizSummary,
  restartMovieAttempt,
} from "../lib/quizProgress.js";
import { readQuizProgress, writeMovieQuizProgress } from "../lib/quizStorage.js";

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}

test("las seis películas tienen cinco preguntas estables y una sola opción correcta", () => {
  assert.equal(quizMovies.length, 6);
  assert.equal(new Set(quizMovies.map((movie) => movie.id)).size, 6);
  quizMovies.forEach((movie) => {
    assert.equal(movie.questions.length, 5);
    assert.equal(new Set(movie.questions.map((question) => question.id)).size, 5);
    movie.questions.forEach((question) => {
      assert.equal(question.options.length, 4);
      assert.equal(question.options.filter((option) => option.id === question.correctOptionId).length, 1);
    });
  });
});

test("una pregunta no puede responderse dos veces dentro del mismo intento", () => {
  const movie = quizMovies[0], question = movie.questions[0];
  const initial = emptyMovieProgress(movie.id);
  const correct = answerMovieQuestion(initial, question.id, question.correctOptionId, () => "attempt-1");
  const duplicate = answerMovieQuestion(correct, question.id, "d", () => "attempt-2");
  assert.equal(correct.score, 1);
  assert.strictEqual(duplicate, correct);
  assert.equal(duplicate.answers[question.id], question.correctOptionId);
});

test("el marcador distingue correctas, incorrectas y pendientes sin inflar intentos", () => {
  const movie = quizMovies[0];
  let progress = emptyMovieProgress(movie.id);
  progress = answerMovieQuestion(progress, movie.questions[0].id, movie.questions[0].correctOptionId, () => "attempt-1");
  progress = answerMovieQuestion(progress, movie.questions[1].id, "a", () => "attempt-1");
  assert.deepEqual(movieQuizSummary(progress, movie.id), {
    answered: 2, correct: 1, incorrect: 1, pending: 3, total: 5, status: "in-progress",
  });
  const repeated = restartMovieAttempt(progress, () => "attempt-2");
  assert.equal(repeated.attemptId, "attempt-2");
  assert.equal(Object.keys(repeated.answers).length, 0);
  assert.equal(repeated.score, 0);
  assert.equal(repeated.bestScore, 1);
  assert.equal(quizSummary({ ...emptyQuizProgress(), [movie.id]: repeated }).answered, 0);
  assert.equal(movieQuizSummary(repeated, movie.id).status, "in-progress");
});

test("la combinación elige un intento completo y nunca fabrica respuestas entre intentos", () => {
  const movie = quizMovies[0];
  let accountMovie = beginMovieAttempt(emptyMovieProgress(movie.id), () => "account-attempt");
  accountMovie = answerMovieQuestion(accountMovie, movie.questions[0].id, movie.questions[0].correctOptionId);
  let guestMovie = beginMovieAttempt(emptyMovieProgress(movie.id), () => "guest-attempt");
  guestMovie = answerMovieQuestion(guestMovie, movie.questions[0].id, "d");
  guestMovie = answerMovieQuestion(guestMovie, movie.questions[1].id, movie.questions[1].correctOptionId);
  const merged = mergeTransferredQuizProgress(
    { ...emptyQuizProgress(), [movie.id]: accountMovie },
    { ...emptyQuizProgress(), [movie.id]: guestMovie },
  )[movie.id];
  assert.equal(merged.attemptId, "guest-attempt");
  assert.equal(merged.answers[movie.questions[0].id], "d");
  assert.equal(merged.answers[movie.questions[1].id], movie.questions[1].correctOptionId);
  assert.equal(Object.keys(merged.answers).length, 2);
  assert.equal(merged.score, 1);
  assert.ok(merged.revision > accountMovie.revision);
});

test("el respaldo local queda separado por UID y el modo prueba usa otra clave", () => {
  const storage = new MemoryStorage(), movie = quizMovies[0], question = movie.questions[0];
  const alice = answerMovieQuestion(emptyMovieProgress(movie.id), question.id, question.correctOptionId, () => "alice-attempt");
  writeMovieQuizProgress(storage, "alice", alice);
  assert.equal(readQuizProgress(storage, "alice")[movie.id].score, 1);
  assert.equal(readQuizProgress(storage, "bob")[movie.id].score, 0);
  writeMovieQuizProgress(storage, "debug", alice, true);
  assert.equal(readQuizProgress(storage, "debug", true)[movie.id].score, 1);
});
