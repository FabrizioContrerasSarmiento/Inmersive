"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import manifest from "@/public/audio/narrator/manifest.json";
import { useNarrative } from "@/components/NarrativeRuntime";
import { levelForPath } from "@/data/levels";
import { DEBUG_UNLOCK_LEVELS } from "@/lib/debugMode";

const NarratorContext = createContext(null);
export const useNarrator = () => useContext(NarratorContext);

export default function NarratorManager({ children }) {
  const { soundEnabled, enableSound, mediaActive } = useNarrative();
  const pathname = usePathname();
  const [enabled, setEnabled] = useState(false);
  const [subtitle, setSubtitle] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const permission = useRef(false);
  const last = useRef(null);
  const active = useRef(null);
  const serial = useRef(0);
  const cancel = useCallback(() => {
    serial.current += 1;
    if (active.current) { active.current.pause(); active.current.removeAttribute("src"); active.current.load(); active.current = null; }
    window.speechSynthesis?.cancel();
  }, []);
  const speak = useCallback((entry) => {
    cancel();
    if (!permission.current || document.hidden || !entry) return;
    const token = serial.current;
    const tts = () => {
      if (token !== serial.current || !permission.current) return;
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { setUnavailable(true); return; }
      const voice = new SpeechSynthesisUtterance(entry.text);
      const spanish = window.speechSynthesis.getVoices().filter((item) => item.lang.startsWith("es"));
      voice.voice = spanish.find((item) => /male|masculin|pablo|jorge|diego|manuel/i.test(item.name)) || spanish[0] || null;
      voice.lang = manifest.voice.lang; voice.rate = manifest.voice.rate; voice.pitch = manifest.voice.pitch; voice.volume = .7;
      voice.onerror = (event) => { if (token === serial.current && !["canceled", "interrupted"].includes(event.error)) setUnavailable(true); };
      window.speechSynthesis.speak(voice);
    };
    if (!entry.src) { tts(); return; } // Planned filenames are never fetched.
    const audio = new Audio(entry.src); active.current = audio; audio.volume = .7;
    let failed = false;
    const fallback = () => { if (!failed) { failed = true; tts(); } };
    audio.onerror = fallback;
    audio.play().catch(fallback);
  }, [cancel]);
  const say = useCallback((levelId, kind, text) => {
    const entry = text ? { text, src: null } : manifest.levels[levelId]?.[kind];
    if (!entry) return;
    last.current = entry; setSubtitle(entry.text); speak(entry);
  }, [speak]);
  useEffect(() => {
    permission.current = enabled && soundEnabled && !mediaActive;
    if (mediaActive) last.current = null;
    if (permission.current) speak(last.current); else cancel();
  }, [enabled, soundEnabled, mediaActive, cancel, speak]);
  useEffect(() => {
    cancel(); last.current = null;
    const timer = window.setTimeout(() => setSubtitle(""), 0);
    return () => { window.clearTimeout(timer); cancel(); };
  }, [pathname, cancel]);
  useEffect(() => {
    const hide = () => { if (document.hidden) cancel(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); cancel(); };
  }, [cancel]);
  async function toggle() {
    if (enabled) { setEnabled(false); cancel(); }
    else { await enableSound(true); setUnavailable(false); setEnabled(true); }
  }
  const level = levelForPath(pathname);
  return <NarratorContext.Provider value={{ say, subtitle, enabled, unavailable }}>
    {children}
    {!mediaActive && level && (level.ready || DEBUG_UNLOCK_LEVELS) && <button className="narrator-seal" aria-pressed={enabled} aria-label={enabled ? "Desactivar narrador" : "Activar narrador"} onClick={toggle}>{enabled ? soundEnabled ? "Voz del ogro: sí" : "Voz en silencio" : "Voz del ogro: no"}</button>}
  </NarratorContext.Provider>;
}
