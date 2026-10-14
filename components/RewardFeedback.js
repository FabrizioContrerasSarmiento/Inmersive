"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { useNarrative } from "@/components/NarrativeRuntime";

export default function RewardFeedback({ clue, onFinished }) {
  const page = useRef(null); const callback = useRef(onFinished);
  const { playSound } = useNarrative();
  useEffect(() => { callback.current = onFinished; }, [onFinished]);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const target = document.querySelector(".page-seals")?.getBoundingClientRect();
      const from = page.current.getBoundingClientRect();
      const timeline = gsap.timeline({ onComplete: () => callback.current?.() });
      timeline.from(page.current, { opacity: 0, y: 25, rotate: -7, duration: 0.35 })
        .to(page.current, { x: (target ? target.x + target.width / 2 : innerWidth - 70) - from.x - from.width / 2, y: (target ? target.y + target.height / 2 : 20) - from.y - from.height / 2, scale: 0.12, rotate: 12, opacity: 0, duration: 0.85, delay: 0.75, ease: "power2.inOut", onStart: () => playSound("reward") });
      if (target) timeline.fromTo(".page-seals", { filter: "brightness(2)" }, { filter: "brightness(1)", duration: 0.35 });
      return () => timeline.kill();
    });
    media.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(page.current, { clearProps: "all" });
      playSound("reward");
      const delay = gsap.delayedCall(1.3, () => callback.current?.());
      return () => delay.kill();
    });
    return () => media.revert();
  }, [playSound]);
  return <div className="reward-feedback" role="status"><div className="reward-page" ref={page}><span aria-hidden="true">❧</span><strong>{clue}</strong><small>Una página vuelve al libro</small></div></div>;
}
