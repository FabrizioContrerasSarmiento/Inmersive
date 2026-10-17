"use client";

import { useEffect, useMemo, useState } from "react";
import ChapterScene from "@/components/ChapterScene";
import LevelFrame from "@/components/levels/LevelFrame";
import MirrorSearch from "@/components/levels/mirror/MirrorSearch";
import MirrorCapture from "@/components/levels/mirror/MirrorCapture";
import MirrorAssembly from "@/components/levels/mirror/MirrorAssembly";
import MirrorSeal from "@/components/levels/mirror/MirrorSeal";
import { useNarrative } from "@/components/NarrativeRuntime";
import { useNarrator } from "@/components/NarratorManager";
import useLevelSession from "@/hooks/useLevelSession";
import { createMirrorPuzzle } from "@/lib/mirrorPuzzle";

const titles = ["Los reflejos ocultos", "Lo que el espejo quiere olvidar", "Una verdad en cuatro pedazos", "El último sello"];
const whispers = [
  "La niebla esconde cuatro signos enteros. No confundas sus reflejos con los ecos agrietados.",
  "Sujetá cada recuerdo y guialo hasta el círculo. Allí podrás anclarlo.",
  "Los bordes recuerdan su lugar. Girá cada signo hacia arriba antes de unirlo.",
  "La cebolla despeja el engaño. El pergamino conserva el orden del último sello.",
];
const instructions = [
  "Apartá la niebla con el cursor, el dedo o el foco de teclado. Sostené la luz y elegí los cuatro signos enteros. Los reflejos falsos tienen el signo atravesado por una grieta.",
  "Arrastrá un fragmento hasta el círculo central y soltalo dentro. También podés elegirlo con Tab y guiarlo con WASD, flechas o controles táctiles. Anclar reflejo confirma la captura; el círculo nunca captura automáticamente.",
  "Girá los fragmentos con R o ↻ hasta que sus signos miren hacia arriba. Arrastralos al hueco que coincide con su forma; también podés seleccionar una pieza y activar su hueco con Enter o Espacio.",
  "Abrí tres capas de la Cebolla encantada para despejar los signos. Leé el Pergamino real y girá los tres aros siguiendo su orden, de afuera hacia adentro. Los dos objetos deben haber sido obtenidos durante el viaje.",
];
const hints = ["Un signo entero conserva su forma. Una grieta que lo cruza pertenece a un eco.", "Podés guiar con las flechas y confirmar cuando el fragmento esté dentro del círculo.", "Mirá los bordes curvos del marco y dejá el signo del fragmento hacia arriba.", "La cebolla vuelve visibles los aros; el pergamino indica el orden desde afuera hacia el centro."];
const noop = () => {};
const emptyInventory = new Set();

export default function MirrorLevel({ level, checkpoint = 0, onCheckpoint, onComplete, discovered = emptyInventory }) {
  const { state, send } = useLevelSession({ checkpoint, phases: 4, attempts: 3, marksByStage: [4, 4, 4, 1], cooldownMs: 240 });
  const puzzle = useMemo(() => createMirrorPuzzle(state.seed), [state.seed]);
  const { say } = useNarrator();
  const { playSound } = useNarrative();
  const [hint, setHint] = useState("");
  useEffect(() => { const timer = window.setTimeout(() => say(level.id, "intro"), 30); return () => window.clearTimeout(timer); }, [level.id, say]);
  function begin() { const seed = window.crypto.getRandomValues(new Uint32Array(1))[0]; send({ type: "start", seed }); say(level.id, "intro", whispers[state.stage]); }
  function correct() {
    if (state.stage === 3 && (!discovered.has("cebolla-encantada") || !discovered.has("pergamino-real"))) return false;
    const next = send({ type: "correct" }); if (!next) return false;
    setHint("");
    playSound("symbolCorrect", next.marks % 3);
    if (next.status === "checkpoint") { onCheckpoint(level.id, next.stage); setHint(""); say(level.id, "intro", "Una parte del espejo queda a salvo. El siguiente recuerdo todavía se resiste."); }
    else if (next.status === "complete") { playSound("mirrorResolve"); onComplete(level.id); }
    return true;
  }
  function wrong() {
    const next = send({ type: "wrong" }); if (!next) return;
    setHint("");
    playSound("error"); say(level.id, "error", next.feedback === "retry" ? "Tres ecos falsos. Sólo esta fase vuelve a empezar; los recuerdos anteriores siguen a salvo." : undefined);
  }
  function requestHint() { setHint(hints[state.stage]); say(level.id, "hint", hints[state.stage]); }
  return <LevelFrame level={level} session={state} onHint={requestHint} canRequestHint={state.failures >= 2 || state.stage === 1} hint={hint} instructions={instructions[state.stage]}>
    <ChapterScene chapterId="castillo" state={{ angle: state.status === "complete" ? 2 : 0, solved: state.status === "complete" }} onAction={noop} />
    <div className="mirror-veil" aria-hidden="true" />
    {state.status === "waiting" && <div className="lantern-rest"><span aria-hidden="true">◈</span><h2>{titles[state.stage]}</h2><p>{instructions[state.stage]}</p><button type="button" className="paper-tag" onClick={begin}>Escuchar al espejo</button>{checkpoint > 0 && <small>Los recuerdos anteriores quedaron guardados.</small>}</div>}
    {state.status === "playing" && <div key={state.revision} className="mirror-workspace" data-phase={state.stage + 1}>
      {state.stage === 0 && <MirrorSearch puzzle={puzzle} seed={state.seed} onCorrect={correct} onWrong={wrong} />}
      {state.stage === 1 && <MirrorCapture puzzle={puzzle} onCorrect={correct} />}
      {state.stage === 2 && <MirrorAssembly puzzle={puzzle} onCorrect={correct} onWrong={wrong} onRotate={() => playSound("mirrorStep", state.marks)} />}
      {state.stage === 3 && <MirrorSeal puzzle={puzzle} discovered={discovered} onCorrect={correct} onWrong={wrong} onSound={playSound} onNarrate={(text) => say(level.id, "intro", text)} />}
    </div>}
    {state.status === "checkpoint" && <div className="lantern-rest" role="status"><span aria-hidden="true">✧</span><h2>{titles[state.stage]}</h2><p>{instructions[state.stage]}</p><button type="button" className="paper-tag" onClick={() => { send({ type: "continue" }); playSound("paper"); say(level.id, "intro", whispers[state.stage]); }}>Seguir restaurando el espejo →</button></div>}
  </LevelFrame>;
}
