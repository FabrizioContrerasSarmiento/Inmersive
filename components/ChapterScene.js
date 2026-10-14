"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { createChapterWorld } from "@/lib/chapterWorlds";

export default function ChapterScene({ chapterId, state, onAction, onPreviewSound }) {
  const host = useRef(null);
  const live = useRef({ state, onAction, onPreviewSound });
  const refresh = useRef(() => {});
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => { live.current = { state, onAction, onPreviewSound }; refresh.current(); }, [state, onAction, onPreviewSound]);
  useEffect(() => {
    const container = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); }
    catch { queueMicrotask(() => setUnavailable(true)); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, .1, 70);
    const world = createChapterWorld(scene, chapterId);
    const ambience = { exposure: .55 };
    const entry = gsap.matchMedia();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, previous = 0, time = 0, hovered = false, press = null, dragAngle = null, dragTone = 0, disposed = false;
    function schedule() {
      if (!frame && !disposed && !document.hidden) frame = requestAnimationFrame(render);
    }
    function render(now) {
      frame = 0;
      const delta = previous ? Math.min((now - previous) / 1000, .25) : .016;
      if (!motion.matches && previous && now - previous < 30) { schedule(); return; }
      previous = now;
      if (!motion.matches) time += delta;
      world.tick(time, delta, dragAngle === null ? live.current.state : { ...live.current.state, previewAngle: dragAngle }, motion.matches, hovered);
      renderer.toneMappingExposure = ambience.exposure;
      renderer.render(scene, camera);
      if (!motion.matches) schedule();
    }
    function resize() {
      const width = Math.max(container.clientWidth, 1), height = Math.max(container.clientHeight, 1);
      camera.aspect = width / height;
      world.layout?.(camera.aspect < .8);
      const distance = Math.max(6.7, 1.95 / (Math.tan(THREE.MathUtils.degToRad(21)) * camera.aspect));
      camera.position.set(0, 2.25, Math.min(distance, 14));
      camera.lookAt(0, 1.03, 0);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(Math.min(window.devicePixelRatio, 2), Math.sqrt(1800000 / (width * height))));
      renderer.setSize(width, height);
      if (world.particles?.material.uniforms.ratio) world.particles.material.uniforms.ratio.value = renderer.getPixelRatio();
      schedule();
    }
    function hit(event) {
      const bounds = canvas.getBoundingClientRect();
      pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const intersection = raycaster.intersectObjects(world.interactive, true)[0];
      let object = intersection?.object;
      while (object && !object.userData.action) object = object.parent;
      return object?.userData.action || false;
    }
    function move(event) {
      if (press?.action === "mirror" && press.id === event.pointerId && !live.current.state.solved) {
        const distance = event.clientX - press.x;
        dragAngle = live.current.state.angle + THREE.MathUtils.clamp(distance / 65, -1, 1);
        const step = Math.floor(Math.abs(distance) / 22);
        if (step > 0 && step !== dragTone) {
          dragTone = step;
          live.current.onPreviewSound?.("mirrorStep", dragAngle);
        }
        schedule();
        return;
      }
      hovered = hit(event);
      canvas.style.cursor = hovered && !live.current.state.solved ? "pointer" : "default";
      canvas.dataset.cursor = hovered && !live.current.state.solved ? "EXAMINAR" : "";
      schedule();
    }
    function down(event) {
      if (event.button !== 0) return;
      press = { x: event.clientX, y: event.clientY, action: hit(event), id: event.pointerId };
      dragAngle = null; dragTone = 0;
      if (press.action) canvas.setPointerCapture(event.pointerId);
    }
    function up(event) {
      if (!press || press.id !== event.pointerId) return;
      const dx = event.clientX - press.x, dy = event.clientY - press.y;
      dragAngle = null;
      if (press.action === "mirror" && Math.abs(dx) > 18 && Math.abs(dy) < 100) {
        live.current.onAction(dx > 0 ? "right" : "left");
      } else if (Math.hypot(dx, dy) < 12 && press.action && hit(event) === press.action) {
        live.current.onAction(press.action === "mirror" ? "right" : press.action);
      }
      press = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      schedule();
    }
    function cancel() { press = null; dragAngle = null; dragTone = 0; schedule(); }
    function leave() { hovered = false; canvas.dataset.cursor = ""; schedule(); }
    function visibility() { previous = 0; if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else schedule(); }
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", cancel);
    canvas.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", visibility);
    motion.addEventListener("change", schedule);
    refresh.current = schedule;
    entry.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(ambience, { exposure: .55 }, { exposure: 1.15, duration: 1.3, ease: "power1.out", onUpdate: schedule });
    });
    entry.add("(prefers-reduced-motion: reduce)", () => { ambience.exposure = 1.15; schedule(); });
    resize();
    return () => {
      disposed = true;
      refresh.current = () => {};
      cancelAnimationFrame(frame);
      entry.revert();
      observer.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", visibility);
      motion.removeEventListener("change", schedule);
      const geometries = new Set(), materials = new Set(), textures = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => materials.add(material));
      });
      materials.forEach((material) => {
        Object.values(material).forEach((value) => { if (value?.isTexture) textures.add(value); });
        Object.values(material.uniforms || {}).forEach(({ value }) => { if (value?.isTexture) textures.add(value); });
        material.dispose();
      });
      textures.forEach((texture) => texture.dispose());
      geometries.forEach((geometry) => geometry.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [chapterId]);

  return <div className="chapter-world" ref={host}>
    {unavailable && <p className="scene-fallback" role="status">La visión del lugar no pudo aparecer. Podés resolver su secreto con los controles del pergamino.</p>}
  </div>;
}
