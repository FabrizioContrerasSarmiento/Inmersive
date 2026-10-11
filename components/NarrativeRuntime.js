"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { gsap } from "gsap";
import { createStoryAudio } from "@/lib/storyAudio";
import StoryCursor from "@/components/StoryCursor";

const NarrativeContext = createContext(null);
export const useNarrative = () => useContext(NarrativeContext);

export default function NarrativeRuntime({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const curtain = useRef(null);
  const transition = useRef(null);
  const pending = useRef(false);
  const timeout = useRef(null);
  const audio = useRef(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundUnavailable, setSoundUnavailable] = useState(false);

  useEffect(() => {
    const engine = createStoryAudio(); audio.current = engine;
    return () => { engine.dispose(); audio.current = null; transition.current?.kill(); window.clearTimeout(timeout.current); };
  }, []);
  const playSound = useCallback((kind) => { void audio.current?.play(kind); }, []);
  async function toggleSound() {
    const next = !soundEnabled;
    const available = await audio.current?.enable(next);
    setSoundEnabled(Boolean(next && available)); setSoundUnavailable(!available);
  }
  const navigate = useCallback((href) => {
    if (pending.current) return;
    if (new URL(href, location.origin).pathname === location.pathname) return;
    playSound("page");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { router.push(href); return; }
    pending.current = true;
    const panels = curtain.current.children;
    curtain.current.style.pointerEvents = "auto";
    transition.current?.kill();
    transition.current = gsap.timeline().set(panels, { xPercent: -105 }).to(panels, {
      xPercent: 0, duration: 0.32, stagger: 0.065, ease: "power2.inOut",
      onComplete: () => router.push(href),
    });
    // Navigation errors must never leave an opaque curtain blocking the page.
    timeout.current = window.setTimeout(() => {
      gsap.set(panels, { xPercent: 105 }); curtain.current.style.pointerEvents = "none"; pending.current = false;
    }, 5000);
  }, [playSound, router]);

  useEffect(() => {
    function follow(event) {
      const anchor = event.target.closest?.("a[href]");
      if (!anchor || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || anchor.target || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || url.pathname === location.pathname || url.hash) return;
      event.preventDefault(); navigate(url.pathname + url.search);
    }
    document.addEventListener("click", follow, true);
    return () => document.removeEventListener("click", follow, true);
  }, [navigate]);

  useEffect(() => {
    window.clearTimeout(timeout.current);
    transition.current?.kill();
    const wasPending = pending.current;
    pending.current = false;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      if (wasPending) transition.current = gsap.to(curtain.current.children, { xPercent: 105, duration: 0.4, stagger: 0.065, ease: "power2.inOut", onComplete: () => { curtain.current.style.pointerEvents = "none"; } });
      else { gsap.set(curtain.current.children, { xPercent: 105 }); curtain.current.style.pointerEvents = "none"; }
    });
    media.add("(prefers-reduced-motion: reduce)", () => {
      transition.current?.kill(); gsap.set(curtain.current.children, { xPercent: 105 }); curtain.current.style.pointerEvents = "none";
    });
    return () => media.revert();
  }, [pathname]);

  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const atmosphere = document.querySelector(".atmosphere");
      if (atmosphere) gsap.fromTo(atmosphere, { opacity: 0 }, { opacity: 1, duration: 1.2, clearProps: "opacity" });
    });
    return () => media.revert();
  }, [pathname]);

  return <NarrativeContext.Provider value={{ playSound, navigate, soundEnabled }}>
    {children}
    <div className="page-curtain" ref={curtain} aria-hidden="true"><span /><span /><span /></div>
    <StoryCursor />
    <button className="story-sound" aria-pressed={soundEnabled} onClick={toggleSound} aria-label={soundEnabled ? "Silenciar sonido" : "Activar sonido"}>{soundEnabled ? "Sonido activo" : "Activar sonido"}</button>
    {soundUnavailable && <p className="audio-unavailable" role="status">Sonido no disponible en este navegador.</p>}
  </NarrativeContext.Provider>;
}
