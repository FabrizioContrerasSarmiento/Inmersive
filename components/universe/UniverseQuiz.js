"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { movieQuizSummary } from "@/lib/quizProgress";

export default function UniverseQuiz({ movie, onAnswer, onClose, onRestart, overallSummary, progress }) {
  const overlay = useRef(null);
  const closeButton = useRef(null);
  const firstPending = useMemo(() => {
    const index = movie.questions.findIndex((question) => !progress.answers[question.id]);
    return index < 0 ? movie.questions.length - 1 : index;
  }, [movie.questions, progress.answers]);
  const [questionIndex, setQuestionIndex] = useState(firstPending);
  const [showResult, setShowResult] = useState(progress.status === "completed");
  const [confirmRestart, setConfirmRestart] = useState(false);
  const question = movie.questions[questionIndex];
  const selectedOptionId = progress.answers[question.id];
  const correct = selectedOptionId === question.correctOptionId;
  const summary = movieQuizSummary(progress, movie.id);

  useEffect(() => {
    const element = overlay.current;
    const former = document.activeElement;
    closeButton.current?.focus();
    function keydown(event) {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab") return;
      const controls = [...element.querySelectorAll('button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')];
      if (!controls.length) return;
      const index = controls.indexOf(document.activeElement);
      event.preventDefault();
      controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus();
    }
    function containFocus(event) { if (!element.contains(event.target)) closeButton.current?.focus(); }
    document.addEventListener("keydown", keydown);
    document.addEventListener("focusin", containFocus);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("focusin", containFocus);
      former?.focus?.();
    };
  }, [onClose]);

  function continueQuiz() {
    if (questionIndex === movie.questions.length - 1) setShowResult(true);
    else setQuestionIndex((index) => index + 1);
  }

  function confirmNewAttempt() {
    onRestart();
    setQuestionIndex(0);
    setShowResult(false);
    setConfirmRestart(false);
  }

  return <section ref={overlay} className="quiz-overlay" role="dialog" aria-modal="true" aria-labelledby="quiz-title">
    <article className="quiz-parchment">
      <button ref={closeButton} type="button" className="quiz-close" onClick={onClose} aria-label="Cerrar quiz">×</button>
      <header>
        <p className="kicker">CRÓNICAS DE MUY MUY LEJANO</p>
        <h2 id="quiz-title">{movie.title}</h2>
      </header>

      {showResult ? <section className="quiz-result" aria-live="polite">
        <span className="quiz-result-seal" aria-hidden="true">✦</span>
        <h3>Acertaste {summary.correct} de {summary.total}</h3>
        <p>{summary.correct === 5 ? "Conocés esta historia como si la hubieras vivido." : "Cada respuesta deja una nueva marca en el libro del reino."}</p>
        {progress.bestScore > summary.correct && <p className="quiz-record">Tu récord en esta película es {progress.bestScore}/5.</p>}
        {overallSummary.title && <div className="quiz-grand-title"><small>TÍTULO DEL UNIVERSO</small><strong>{overallSummary.title}</strong><span>{overallSummary.correct}/30 correctas</span></div>}
        {confirmRestart ? <div className="quiz-restart-confirm" role="alert">
          <p>Se reemplazará el intento actual de esta película. Tu récord se conservará.</p>
          <button type="button" onClick={confirmNewAttempt}>SÍ, EMPEZAR DE NUEVO</button>
          <button type="button" onClick={() => setConfirmRestart(false)}>Cancelar</button>
        </div> : <div className="quiz-result-actions">
          <button type="button" onClick={onClose}>VOLVER AL MUNDO</button>
          <button type="button" onClick={() => setConfirmRestart(true)}>REPETIR QUIZ</button>
        </div>}
      </section> : <>
        <div className="quiz-meta">
          <strong>Pregunta {questionIndex + 1} de {movie.questions.length}</strong>
          <span><b>{summary.correct}</b> correctas · <b>{summary.incorrect}</b> incorrectas</span>
        </div>
        <ol className="quiz-indicators" aria-label="Avance del quiz">
          {movie.questions.map((item, index) => {
            const answer = progress.answers[item.id];
            const state = !answer ? "pending" : answer === item.correctOptionId ? "correct" : "wrong";
            return <li key={item.id} data-state={state} aria-current={index === questionIndex ? "step" : undefined}>
              <span className="visually-hidden">Pregunta {index + 1}: {state === "pending" ? "pendiente" : state === "correct" ? "correcta" : "incorrecta"}</span>
            </li>;
          })}
        </ol>
        <fieldset className="quiz-question" disabled={Boolean(selectedOptionId)}>
          <legend>{question.prompt}</legend>
          <div className="quiz-options">
            {question.options.map((option) => {
              const isSelected = selectedOptionId === option.id;
              const isCorrect = option.id === question.correctOptionId;
              return <button
                key={option.id}
                type="button"
                data-result={selectedOptionId ? isCorrect ? "correct" : isSelected ? "wrong" : "idle" : "idle"}
                onClick={() => onAnswer(question.id, option.id)}
              >
                <span aria-hidden="true">{selectedOptionId && isCorrect ? "✓" : selectedOptionId && isSelected ? "×" : option.id.toUpperCase()}</span>
                {option.label}
              </button>;
            })}
          </div>
        </fieldset>
        {selectedOptionId && <section className="quiz-feedback" data-result={correct ? "correct" : "wrong"} role="status">
          <strong>{correct ? "✓ Respuesta correcta" : "× Respuesta incorrecta"}</strong>
          {!correct && <p>La respuesta correcta es: <b>{question.options.find((option) => option.id === question.correctOptionId)?.label}</b>.</p>}
          <p>{question.explanation}</p>
          <button type="button" onClick={continueQuiz}>{questionIndex === movie.questions.length - 1 ? "VER RESULTADO" : "CONTINUAR"}</button>
        </section>}
      </>}
      <a className="quiz-source" href={movie.source} target="_blank" rel="noreferrer">Fuente oficial de la película</a>
    </article>
  </section>;
}
