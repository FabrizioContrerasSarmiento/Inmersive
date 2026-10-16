"use client";

import { useEffect, useRef } from "react";
import { levelRewards } from "@/data/levelRewards";
import { useNarrative } from "@/components/NarrativeRuntime";
import { useNarrator } from "@/components/NarratorManager";

function RewardSymbol({ type }) {
  const shapes = {
    rune: <><circle cx="60" cy="60" r="39"/><path d="M32 78 L60 29 L88 78 M43 62 H77 M60 20 V13 M60 107 V100"/></>,
    onion: <><path d="M60 16 C45 34 26 46 30 72 C33 95 48 105 60 105 C72 105 87 95 90 72 C94 46 75 34 60 16Z M60 17 C51 45 46 74 60 103 M60 17 C69 45 74 74 60 103 M42 37 Q60 48 78 37"/></>,
    leaf: <><path d="M21 88 Q23 23 96 18 Q99 91 21 88Z M21 88 Q55 55 96 18 M42 65 L43 37 M60 47 L80 53"/></>,
    seal: <><circle cx="60" cy="60" r="39"/><circle cx="60" cy="60" r="31"/><path d="M39 71 L36 48 L49 56 L60 39 L71 56 L84 48 L81 71Z M45 78 H75"/></>,
    scroll: <><path d="M27 21 H83 Q96 21 96 33 Q96 45 84 45 H38 M84 45 V91 Q84 102 72 102 H25 Q14 102 14 90 Q14 78 26 78 H71 M25 78 V32 Q25 21 37 21 M40 56 H70 M40 65 H65"/></>,
    shards: <><path d="M60 15 L82 42 L69 67 L55 38Z M19 54 L48 39 L53 72 L31 94Z M68 73 L87 48 L101 82 L75 104Z M55 80 L65 65 L70 107 L46 101Z"/></>,
    mirror: <><path d="M60 13 C35 13 24 33 24 59 C24 85 35 104 60 104 C85 104 96 85 96 59 C96 33 85 13 60 13Z M60 22 C42 22 33 37 33 59 C33 81 42 95 60 95 C78 95 87 81 87 59 C87 37 78 22 60 22Z M43 82 L72 33 M51 91 L83 47"/></>,
  };
  return <svg className="reward-symbol" viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round">{shapes[type]}</g></svg>;
}

export default function RewardParchment({ levelId, onContinue }) {
  const reward = levelRewards[levelId];
  const overlay = useRef(null);
  const button = useRef(null);
  const used = useRef(false);
  const { playSound } = useNarrative();
  const { say } = useNarrator();
  useEffect(() => {
    const panel = overlay.current;
    const background = [...panel.parentElement.children].filter((element) => element !== panel);
    const previous = background.map((element) => element.inert);
    background.forEach((element) => { element.inert = true; });
    const formerFocus = document.activeElement;
    const timer = window.setTimeout(() => {
      button.current?.focus();
      say(levelId, "complete", reward.narrator);
      playSound("reward");
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320);
    const trap = (event) => {
      if (event.key === "Tab") { event.preventDefault(); button.current?.focus(); }
    };
    const focus = (event) => { if (!panel.contains(event.target)) button.current?.focus(); };
    document.addEventListener("keydown", trap);
    document.addEventListener("focusin", focus);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", trap);
      document.removeEventListener("focusin", focus);
      background.forEach((element, index) => { element.inert = previous[index]; });
      formerFocus?.focus?.();
    };
  }, [levelId, reward, playSound, say]);
  function continueStory() {
    if (used.current) return;
    used.current = true;
    onContinue(levelId === "castillo" ? "/final" : "/mapa");
  }
  return <div ref={overlay} className="reward-overlay" role="dialog" aria-modal="true" aria-labelledby="reward-title" aria-describedby="reward-phrase">
    <div className="reward-parchment">
      <div className="reward-scroll-edge" aria-hidden="true" />
      <span className="reward-kicker">{reward.title}</span>
      <RewardSymbol type={reward.symbol} />
      <h2 id="reward-title">{reward.name}</h2>
      <p id="reward-phrase">{reward.phrase}</p>
      <p className="reward-subtitle" aria-label="Subtítulo del narrador">{reward.narrator}</p>
      <button ref={button} type="button" className="reward-continue" onClick={continueStory}>Continuar →</button>
      <div className="reward-scroll-edge" aria-hidden="true" />
    </div>
  </div>;
}
