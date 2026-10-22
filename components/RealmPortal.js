"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ChapterScene from "@/components/ChapterScene";
import { useNarrative } from "@/components/NarrativeRuntime";

const preview = { stage: 0, marks: 0, failures: 0, status: "waiting" };

export default function RealmPortal({ level, onClose }) {
  const router = useRouter();
  const { navigate, playSound } = useNarrative();
  const panel = useRef(null), enter = useRef(null), committed = useRef(false), started = useRef(false);
  const [travelling, setTravelling] = useState(false);
  const finish = useCallback(() => {
    if (committed.current) return;
    committed.current = true;
    navigate(level.href, { throughPortal: true });
  }, [level.href, navigate]);
  useEffect(() => {
    router.prefetch(level.href);
    const oldFocus = document.activeElement;
    enter.current?.focus();
    function keys(event) {
      if (event.key === "Escape" && !started.current) onClose();
      if (event.key === "Tab") {
        const buttons = [...panel.current.querySelectorAll("button:not(:disabled)")];
        event.preventDefault();
        const index = buttons.indexOf(document.activeElement);
        (buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length] || panel.current).focus();
      }
    }
    const background = [...panel.current.parentElement.children].filter(node => node !== panel.current);
    const previous = background.map(node => node.inert);
    background.forEach(node => { node.inert = true; });
    document.addEventListener("keydown", keys);
    return () => { document.removeEventListener("keydown", keys); background.forEach((node, i) => { node.inert = previous[i]; }); oldFocus?.focus?.(); };
  }, [level.href, onClose, router]);
  useEffect(() => {
    if (!travelling) return;
    // RAF / GSAP suspension must never strand the player inside the portal.
    const timer = window.setTimeout(finish, 1250);
    const visibility = () => { if (document.hidden) finish(); };
    document.addEventListener("visibilitychange", visibility);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", visibility); };
  }, [travelling, finish]);
  function cross() {
    if (started.current) return;
    started.current = true;
    playSound(`travel${level.world[0].toUpperCase()}${level.world.slice(1)}`);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
    else setTravelling(true);
  }
  return <div ref={panel} className="realm-portal" data-realm={level.world} data-travelling={travelling} role="dialog" aria-modal="true" aria-labelledby="portal-title" tabIndex={-1}>
    <div className="portal-vision"><ChapterScene chapterId={level.id} state={preview} portal travelling={travelling} onTraversed={finish} /></div>
    <div className="portal-inscription"><span>{level.regionLabel}</span><h2 id="portal-title">{level.title}</h2>
      <p>{travelling ? "El umbral se abre…" : "Del otro lado, el cuento te espera."}</p>
      <div><button ref={enter} type="button" className="ink-action" onClick={cross} disabled={travelling}>Atravesar el portal →</button><button type="button" className="ink-action" onClick={onClose} disabled={travelling}>Volver al mapa</button></div>
    </div>
  </div>;
}
