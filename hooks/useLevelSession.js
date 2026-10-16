"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { advanceSession, initialSession } from "@/lib/levelSession";

export default function useLevelSession({ checkpoint = 0, phases, attempts, marks = 5, marksByStage, runeFinal = false, resetOnWrong = false, cooldownMs = 650 }) {
  const [state, setState] = useState(() => initialSession(checkpoint));
  const current = useRef(state);
  const lockedUntil = useRef(0);
  const [elapsed, setElapsed] = useState(0);
  const send = useCallback((event) => {
    const now = performance.now();
    if (["correct", "wrong"].includes(event.type) && now < lockedUntil.current) return null;
    const previous = current.current;
    const next = advanceSession(previous, event, { phases, attempts, marks, marksByStage, runeFinal, resetOnWrong });
    if (next === previous) return null;
    lockedUntil.current = now + cooldownMs;
    current.current = next;
    setState(next);
    return next;
  }, [phases, attempts, marks, marksByStage, runeFinal, resetOnWrong, cooldownMs]);
  useEffect(() => {
    if (state.status !== "playing") return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (!document.hidden) setElapsed((value) => value + Math.min(1, (now - last) / 1000));
      last = now;
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.status]);
  return { state, send, elapsed: Math.floor(elapsed) };
}
