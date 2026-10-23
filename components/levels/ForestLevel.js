"use client";

import { useEffect, useMemo, useState } from 'react';
import ChapterScene from '@/components/ChapterScene';
import LevelFrame from '@/components/levels/LevelFrame';
import RhythmField from '@/components/levels/rhythm/RhythmField';
import { useNarrative } from '@/components/NarrativeRuntime';
import { useNarrator } from '@/components/NarratorManager';
import useLevelSession from '@/hooks/useLevelSession';
import { createRhythmChart } from '@/lib/forestRhythm';

const stageNames = ['El primer latido', 'Las ramas responden', 'La luz que se sostiene'];
const instructions = ['Una luz por vez. Pulsá A, S, D o F cuando alcance su aro.', 'El bosque intercala luces más cercanas. Seguí cada sendero con la mirada.', 'Algunas luces llevan una estela: mantené la tecla o el dedo hasta que termine de pasar.'];
const noop = () => {};
export default function ForestLevel({ level, checkpoint = 0, onCheckpoint, onComplete }) {
  const { state, send } = useLevelSession({ checkpoint, phases: 3, attempts: 3, marks: 1, resetOnWrong: true, cooldownMs: 0 });
  const chart = useMemo(() => createRhythmChart(state.seed, state.stage), [state.seed, state.stage]);
  const { say } = useNarrator(), { playSound } = useNarrative();
  const [hint, setHint] = useState(''), [hits, setHits] = useState(0), [errors, setErrors] = useState(0), [feedback, setFeedback] = useState('');
  useEffect(() => { const timer = setTimeout(() => say(level.id, 'intro', instructions[checkpoint]), 30); return () => clearTimeout(timer); }, [level.id, checkpoint, say]);
  function begin() { send({ type: 'start', seed: window.crypto.getRandomValues(new Uint32Array(1))[0] }); }
  function event(result, count, mistakes) {
    setHits(count); setErrors(mistakes); setFeedback(result.type === 'miss' ? 'wrong' : 'correct');
    if (result.type === 'failed') say(level.id, 'error');
    if (result.type !== 'complete') return;
    const next = send({ type: 'correct' }); if (!next) return;
    setHits(0); setErrors(0); setHint('');
    if (next.status === 'checkpoint') { onCheckpoint(level.id, next.stage); playSound('magic'); say(level.id, 'intro', instructions[next.stage]); }
    else if (next.status === 'complete') onComplete(level.id);
  }
  function retry() { send({ type: 'wrong' }); setHits(0); setErrors(0); setFeedback(''); playSound('paper'); say(level.id, 'intro', instructions[state.stage]); }
  function requestHint() { const text = 'Mirá el aro, no la parte alta del sendero. Pulsá cuando el centro de la luz lo cruce; en las estelas, soltá recién cuando desaparezca la cola.'; setHint(text); say(level.id, 'hint', text); }
  return <LevelFrame level={level} session={{ ...state, mistakes: errors }} layout="flow" compactDialogue backdrop={<ChapterScene chapterId="bosque" state={{ ...state, marks: hits, stageTarget: chart.notes.length, feedback }} onAction={noop} />} onHint={requestHint} canRequestHint={state.failures >= 2} hint={hint} instructions="Cuatro senderos corresponden a A, S, D y F. Pulsá la tecla o su piedra táctil cuando la luciérnaga cruce el aro. Si lleva una estela, sostené hasta que termine. Tres errores repiten sólo este tramo; los claros anteriores quedan guardados. No necesitás audio. Podés pausar; al cambiar de ventana el tiempo también se detiene.">
    {state.status === 'waiting' && <div className="trial-rest"><span>♧</span><h2>{stageNames[state.stage]}</h2><p>{instructions[state.stage]}</p><p>El aro y las luces marcan el ritmo incluso en silencio.</p><button className="paper-tag" onClick={begin}>Marcar el pulso</button>{checkpoint > 0 && <small>El último claro sigue guardado.</small>}</div>}
    {state.status === 'playing' && <RhythmField key={state.revision} chart={chart} onEvent={event} onRetry={retry} playSound={playSound} />}
    {state.status === 'checkpoint' && <div className="trial-rest" role="status"><span>❧</span><h2>{stageNames[state.stage]}</h2><p>{instructions[state.stage]}</p><small>Tramo {state.stage} guardado.</small><button className="paper-tag" onClick={() => { send({ type: 'continue' }); playSound('paper'); }}>Escuchar el siguiente claro →</button></div>}
  </LevelFrame>;
}
