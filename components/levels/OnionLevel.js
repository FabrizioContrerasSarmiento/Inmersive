"use client";

import { useEffect, useMemo, useState } from 'react';
import ChapterScene from '@/components/ChapterScene';
import LevelFrame from '@/components/levels/LevelFrame';
import HaySearch from '@/components/levels/haystack/HaySearch';
import SackSeams from '@/components/levels/haystack/SackSeams';
import { useNarrative } from '@/components/NarrativeRuntime';
import { useNarrator } from '@/components/NarratorManager';
import useLevelSession from '@/hooks/useLevelSession';
import { createHaystack, hayTargets } from '@/lib/haystackPuzzle';

const titles = ['La aguja en el pajar', 'Las primeras costuras', 'El corazón del saco'];
const whispers = ['Un saco encantado guarda la cebolla. Encontrá la aguja: es fina, brilla y tiene un ojo ovalado.', 'Encontraste la aguja. Deshacé tres costuras siguiendo el hilo dorado.', 'Cuatro puntadas sostienen el último sello. La cebolla espera adentro.'];
const noop = () => {};
export default function OnionLevel({ level, checkpoint = 0, onCheckpoint, onComplete }) {
  const { state, send } = useLevelSession({ checkpoint, phases: 3, attempts: 3, marksByStage: hayTargets, cooldownMs: 100 });
  const objects = useMemo(() => createHaystack(state.seed), [state.seed]);
  const { say } = useNarrator(), { playSound } = useNarrative();
  const [hint, setHint] = useState('');
  useEffect(() => { const timer = setTimeout(() => say(level.id, 'intro', whispers[checkpoint]), 30); return () => clearTimeout(timer); }, [level.id, checkpoint, say]);
  function begin() { send({ type: 'start', seed: window.crypto.getRandomValues(new Uint32Array(1))[0] }); say(level.id, 'intro', whispers[state.stage]); }
  function correct() {
    const next = send({ type: 'correct' }); if (!next) return;
    setHint(''); playSound('onionLayer', next.marks);
    if (next.status === 'checkpoint') { onCheckpoint(level.id, next.stage); say(level.id, 'intro', whispers[next.stage]); playSound('magic'); }
    else if (next.status === 'complete') onComplete(level.id);
  }
  function wrong() { const next = send({ type: 'wrong' }); if (!next) return; playSound('error'); say(level.id, 'error'); }
  function requestHint() {
    const text = state.stage ? 'Empezá en el ojal numerado dorado y terminá en el círculo pequeño. Con teclado, mantené la tecla hasta que ceda.' : 'El destello plateado aparece en una zona del pajar. Barré allí y buscá el ojo ovalado: los clavos y alfileres tienen cabeza maciza.';
    setHint(text); say(level.id, 'hint', text);
  }
  return <LevelFrame level={level} session={state} layout="flow" compactDialogue backdrop={state.status === "playing" ? <div className="hay-background" aria-hidden="true" /> : <ChapterScene chapterId="bosque" state={state} onAction={noop} />} onHint={requestHint} hint={hint} instructions="Barré la paja con mouse o dedo. Con teclado, elegí una zona con las flechas, mantené Espacio para apartarla y Enter para examinar. La aguja tiene ojo ovalado; los señuelos no. Después, arrastrá la aguja a lo largo de cada hilo dorado o mantené Espacio/Enter sobre su ojal. Tres desvíos reinician sólo las costuras de esta etapa.">
    {state.status === 'waiting' && <div className="trial-rest"><span>❧</span><h2>{titles[state.stage]}</h2><p>{whispers[state.stage]}</p><button className="paper-tag" onClick={begin}>{state.stage ? 'Tomar la aguja' : 'Buscar entre la paja'}</button>{checkpoint > 0 && <small>La aguja y las etapas anteriores siguen guardadas.</small>}</div>}
    {state.status === 'playing' && (state.stage === 0 ? <HaySearch key={state.revision} objects={objects} onFound={correct} playSound={playSound} /> : <SackSeams key={state.revision} objects={objects} stage={state.stage} marks={state.marks} onStitch={correct} onWrong={wrong} />)}
    {state.status === 'checkpoint' && <div className="trial-rest" role="status"><span>✦</span><h2>{titles[state.stage]}</h2><p>{whispers[state.stage]}</p><small>Etapa anterior guardada.</small><button className="paper-tag" onClick={() => { send({ type: 'continue' }); playSound('paper'); }}>Continuar con el saco →</button></div>}
  </LevelFrame>;
}
