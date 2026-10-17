"use client";

import { useEffect, useRef } from "react";
import { stepParticle } from "@/lib/interactiveParticles";
import { seededRandom } from "@/lib/fireflyPuzzle";

export default function InteractiveParticles({ targets, pointer, onReveal, onConceal, active, darkness = 0, seed = 1, returning = false, variant = "fireflies" }) {
  const canvasRef = useRef(null);
  const live = useRef({ active, darkness, onReveal, onConceal });
  useEffect(() => { live.current = { active, darkness, onReveal, onConceal }; }, [active, darkness, onReveal, onConceal]);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    if (!context) return;
    const host = canvas.parentElement;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 1, height = 1, frame = null, last = 0, disposed = false, particles = [];
    const exposure = new Map(), revealed = new Set();
    const random = seededRandom(seed);
    function resize() {
      width = host.clientWidth; height = host.clientHeight;
      const ratio = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.max(1, Math.round(width * ratio)); canvas.height = Math.max(1, Math.round(height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      particles = targets.flatMap((target) => Array.from({ length: width < 500 ? 12 : 20 }, () => {
        const angle = random() * Math.PI * 2, radius = 8 + random() * 26;
        const homeX = target.x * width + Math.cos(angle) * radius;
        const homeY = target.y * height + Math.sin(angle) * radius;
        return { x: homeX, y: homeY, homeX, homeY, vx: 0, vy: 0, size: .6 + random() * 1.5, phase: random() * Math.PI * 2 };
      }));
      schedule();
    }
    function schedule() { if (!disposed && !document.hidden && frame === null) frame = requestAnimationFrame(draw); }
    function draw(now) {
      frame = null;
      if (last && now - last < (motion.matches ? 65 : 30)) { schedule(); return; }
      const elapsed = Math.min(1, last ? (now - last) / 1000 : .016);
      const dt = Math.min(.05, elapsed); last = now;
      const location = pointer.current;
      const lamp = { x: (location?.x || 0) * width, y: (location?.y || 0) * height, active: Boolean(location?.active && live.current.active) };
      const radius = Math.min(115, Math.max(65, width * .17));
      context.clearRect(0, 0, width, height);
      const fog = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * .55);
      const fogColor = variant === "embers" ? "28, 15, 19" : variant === "shadow" ? "13, 10, 24" : "4, 12, 9";
      fog.addColorStop(0, `rgba(${fogColor}, ${.12 + live.current.darkness * .12})`);
      fog.addColorStop(1, `rgba(${fogColor},0)`);
      context.fillStyle = fog; context.fillRect(0, 0, width, height);
      if (lamp.active) {
        const glow = context.createRadialGradient(lamp.x, lamp.y, 4, lamp.x, lamp.y, radius);
        glow.addColorStop(0, "rgba(229,199,116,.16)"); glow.addColorStop(1, "rgba(104,136,67,0)");
        context.fillStyle = glow; context.fillRect(0, 0, width, height);
      }
      for (const particle of particles) {
        stepParticle(particle, lamp, dt, radius, motion.matches);
        const alpha = motion.matches ? .65 : .45 + Math.sin(now * .0016 + particle.phase) * .24;
        context.fillStyle = variant === "embers" ? `rgba(239,132,66,${alpha})` : variant === "shadow" ? `rgba(147,154,173,${alpha * .7})` : `rgba(218,220,135,${alpha})`;
        context.beginPath(); context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2); context.fill();
      }
      let inspecting = false;
      if (live.current.active) for (const target of targets) {
        if (revealed.has(target.id) && !returning) continue;
        const distance = lamp.active ? Math.hypot(lamp.x - target.x * width, lamp.y - target.y * height) : Infinity;
        if (distance < radius * .55) inspecting = true;
        const value = Math.max(0, Math.min(1.2, (exposure.get(target.id) || 0) + (distance < radius * .55 ? elapsed : -elapsed * .28)));
        exposure.set(target.id, value);
        // Holding light is the essential interaction, even in reduced motion.
        if (value >= 1.15 && !revealed.has(target.id)) { revealed.add(target.id); live.current.onReveal(target.id); }
        if (returning && value < .08 && revealed.delete(target.id)) live.current.onConceal?.(target.id);
      }
      if (!motion.matches || inspecting || (returning && [...exposure.values()].some((value) => value > 0))) schedule();
    }
    function visibility() { last = 0; if (document.hidden) { cancelAnimationFrame(frame); frame = null; } else schedule(); }
    const events = ["pointermove", "pointerdown", "pointerleave", "pointercancel", "focusin", "focusout", "keydown"];
    events.forEach((event) => host.addEventListener(event, schedule));
    const observer = new ResizeObserver(resize); observer.observe(host);
    document.addEventListener("visibilitychange", visibility);
    motion.addEventListener("change", schedule);
    resize();
    return () => { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); events.forEach((event) => host.removeEventListener(event, schedule)); document.removeEventListener("visibilitychange", visibility); motion.removeEventListener("change", schedule); particles = []; exposure.clear(); revealed.clear(); canvas.width = 1; canvas.height = 1; };
  }, [targets, pointer, seed, returning, variant]);
  return <canvas className="interactive-dust" ref={canvasRef} aria-hidden="true" />;
}
