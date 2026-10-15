"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { useNarrative } from "@/components/NarrativeRuntime";

export default function RewardFeedback({ clue, onFinished }) {
  const page = useRef(null); const callback = useRef(onFinished);
  const { playSound } = useNarrative();
  useEffect(() => { callback.current = onFinished; }, [onFinished]);
  useEffect(() => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      callback.current?.();
    };
    // Navigation must not depend exclusively on GSAP's ticker: browsers may
    // throttle it in background tabs while the persisted puzzle is complete.
    const fallback = window.setTimeout(finish, 2600);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const timeline = gsap.timeline({ onComplete: finish });
      timeline.from(page.current, { opacity: 0, y: 25, rotate: -7, duration: 0.35 })
        .to(page.current, { y: -18, scale: 0.88, opacity: 0, duration: 0.85, delay: 0.75, ease: "power2.inOut", onStart: () => playSound("reward") });
      return () => timeline.kill();
    });
    media.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(page.current, { clearProps: "all" });
      playSound("reward");
      const delay = window.setTimeout(finish, 1300);
      return () => window.clearTimeout(delay);
    });
    return () => { window.clearTimeout(fallback); media.revert(); };
  }, [playSound]);
  return <div className="reward-feedback" role="status"><div className="reward-page" ref={page}><span aria-hidden="true">❧</span><strong>{clue}</strong><small>Una página vuelve al libro</small></div></div>;
}
