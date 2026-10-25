"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { gsap } from "gsap";
import { createStoryAudio } from "@/lib/storyAudio";
import { levelForPath } from "@/data/levels";
import StoryCursor from "@/components/StoryCursor";

const NarrativeContext = createContext(null);
export const useNarrative = () => useContext(NarrativeContext);
const journeyFor = (href) => levelForPath(href)?.world || "book";
const sceneFor = (pathname) => levelForPath(pathname)?.world || (pathname === "/final" ? "pantano" : pathname === "/" ? "portada" : "book");

export default function NarrativeRuntime({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const curtain = useRef(null);
  const transition = useRef(null);
  const pending = useRef(false);
  const timeout = useRef(null);
  const mediaRelease = useRef(null);
  const audio = useRef(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundUnavailable, setSoundUnavailable] = useState(false);
  const [mediaActive, setMediaActive] = useState(false);
  const [portalArrival, setPortalArrival] = useState(null);

  useEffect(() => {
    const engine = createStoryAudio(); audio.current = engine;
    return () => { engine.dispose(); audio.current = null; transition.current?.kill(); window.clearTimeout(timeout.current); window.clearTimeout(mediaRelease.current); };
  }, []);
  const playSound = useCallback((kind, detail) => { audio.current?.play(kind, detail); }, []);
  const enableSound = useCallback(async (next) => {
    const available = await audio.current?.enable(next);
    setSoundEnabled(Boolean(next && available)); setSoundUnavailable(!available);
    return available;
  }, []);
  function toggleSound() { void enableSound(!soundEnabled); }
  const beginMedia = useCallback(() => {
    window.clearTimeout(mediaRelease.current);
    audio.current?.setSuspended(true);
    setMediaActive(true);
  }, []);
  const endMedia = useCallback(() => {
    window.clearTimeout(mediaRelease.current);
    setMediaActive(false);
    // Let a simultaneous route change select its new scene before ambience resumes.
    mediaRelease.current = window.setTimeout(() => audio.current?.setSuspended(false), 0);
  }, []);
  const navigate = useCallback((href, options = {}) => {
    if (pending.current) return;
    if (new URL(href, location.origin).pathname === location.pathname) return;
    if (options.throughPortal) { setPortalArrival(href); router.push(href); return; }
    setPortalArrival(null);
    const journey = journeyFor(href);
    playSound(`travel${journey[0].toUpperCase()}${journey.slice(1)}`);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { router.push(href); return; }
    pending.current = true;
    let committed = false;
    const commitNavigation = () => {
      if (committed) return;
      committed = true;
      router.push(href);
    };
    const panels = curtain.current.children;
    curtain.current.dataset.journey = journey;
    curtain.current.style.pointerEvents = "auto";
    transition.current?.kill();
    const vertical = journey === "pantano";
    const from = vertical ? { yPercent: 110, xPercent: 0, scaleX: 1, opacity: 1, rotationY: 0 } : journey === "castillo" ? { xPercent: 0, yPercent: 0, scaleX: .04, opacity: .25, rotationY: 0, transformOrigin: "center center" } : journey === "book" ? { xPercent: 0, yPercent: 0, scaleX: 1, opacity: .3, rotationY: -50, transformOrigin: "left center" } : { xPercent: -105, yPercent: 0, scaleX: 1, opacity: 1, rotationY: 0 };
    const to = vertical ? { yPercent: 0, duration: .42 } : journey === "castillo" ? { scaleX: 1, opacity: 1, duration: .42 } : journey === "book" ? { rotationY: 0, opacity: 1, duration: .4 } : { xPercent: 0, duration: .32 };
    transition.current = gsap.timeline().set(panels, from).to(panels, {
      ...to, stagger: journey === "duloc" ? .035 : .065, ease: journey === "duloc" ? "power3.in" : "power2.inOut",
      onComplete: commitNavigation,
    });
    // Route changes must not depend exclusively on GSAP's ticker. The commit is
    // idempotent, so this only acts when the transition did not finish normally.
    timeout.current = window.setTimeout(() => {
      transition.current?.kill();
      commitNavigation();
    }, 1200);
  }, [playSound, router]);

  useEffect(() => {
    function follow(event) {
      const anchor = event.target.closest?.("a[href]");
      if (!anchor || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || anchor.target || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || url.pathname === location.pathname || url.hash) return;
      const bounds = anchor.getBoundingClientRect();
      curtain.current?.style.setProperty("--journey-x", `${bounds.left + bounds.width / 2}px`);
      curtain.current?.style.setProperty("--journey-y", `${bounds.top + bounds.height / 2}px`);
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
      if (wasPending) transition.current = gsap.to(curtain.current.children, { xPercent: 105, yPercent: 0, scaleX: 1, opacity: 1, rotationY: 0, duration: 0.4, stagger: 0.065, ease: "power2.inOut", onComplete: () => { curtain.current.style.pointerEvents = "none"; } });
      else { gsap.set(curtain.current.children, { xPercent: 105, yPercent: 0, scaleX: 1, opacity: 1, rotationY: 0 }); curtain.current.style.pointerEvents = "none"; }
    });
    media.add("(prefers-reduced-motion: reduce)", () => {
      transition.current?.kill(); gsap.set(curtain.current.children, { xPercent: 105, yPercent: 0, scaleX: 1, opacity: 1, rotationY: 0 }); curtain.current.style.pointerEvents = "none";
    });
    return () => media.revert();
  }, [pathname]);

  useEffect(() => {
    audio.current?.setScene(sceneFor(pathname));
  }, [pathname]);
  useEffect(() => {
    const visibility = () => audio.current?.setVisible(!document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);

  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const atmosphere = document.querySelector(".atmosphere");
      if (atmosphere) gsap.fromTo(atmosphere, { opacity: 0 }, { opacity: 1, duration: 1.2, clearProps: "opacity" });
    });
    return () => media.revert();
  }, [pathname]);

  return <NarrativeContext.Provider value={{ playSound, navigate, soundEnabled, enableSound, portalArrival, mediaActive, beginMedia, endMedia }}>
    {children}
    <div className="page-curtain" ref={curtain} aria-hidden="true"><span /><span /><span /></div>
    <StoryCursor />
    {!mediaActive && <button className="story-sound" aria-pressed={soundEnabled} onClick={toggleSound} aria-label={soundEnabled ? "Silenciar sonido" : "Activar sonido"}>{soundEnabled ? "Sonido activo" : "Activar sonido"}</button>}
    {!mediaActive && soundUnavailable && <p className="audio-unavailable" role="status">Sonido no disponible en este navegador.</p>}
  </NarrativeContext.Provider>;
}
