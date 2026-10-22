"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { createChapterWorld } from "@/lib/chapterWorlds";
import { addRealmAtmosphere } from "@/lib/realmAtmosphere";
import { realmFor, realmPresentation } from "@/lib/realmPresentation";
import { useNarrative } from "@/components/NarrativeRuntime";

export default function ChapterScene({ chapterId, state, onAction, onPreviewSound, portal = false, travelling = false, onTraversed }) {
  const host = useRef(null);
  const { playSound, portalArrival } = useNarrative();
  const arrivedByPortal = !portal && portalArrival === `/archivo/${chapterId}`;
  const live = useRef({ state, onAction, onPreviewSound, travelling, onTraversed });
  const refresh = useRef(() => {});
  const inspect = useRef(() => {});
  const [unavailable, setUnavailable] = useState(false);
  const [detail, setDetail] = useState("");
  const realm = realmFor(chapterId);
  const details = realm === "pantano" ? [["hongos", "Hongos"], ["huellas", "Huellas"]] : realm === "duloc" ? [["campana", "Campana"], ["rosa", "Rosa de piedra"]] : [["eco", "Eco de cristal"], ["cadena", "Cadena"]];

  useEffect(() => { live.current = { state: realmPresentation(chapterId, state), onAction, onPreviewSound: onPreviewSound || playSound, travelling, onTraversed }; refresh.current(); }, [state, onAction, onPreviewSound, chapterId, playSound, travelling, onTraversed]);
  useEffect(() => {
    const container = host.current;
    let disposed = false;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); }
    catch {
      queueMicrotask(() => { if (!disposed) setUnavailable(true); });
      return () => { disposed = true; };
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = renderer.domElement;
    canvas.setAttribute("role", "img");
    container.appendChild(canvas);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, .1, 70);
    const world = createChapterWorld(scene, chapterId);
    addRealmAtmosphere(world, realmFor(chapterId), portal);
    if (world.gateway) scene.attach(world.gateway);
    const keyLight = new THREE.DirectionalLight("#efddb1", 1.2);
    keyLight.position.set(-3, 6, 4); keyLight.castShadow = true;
    keyLight.shadow.mapSize.setScalar(window.innerWidth < 700 ? 512 : 1024);
    Object.assign(keyLight.shadow.camera, { left: -5, right: 5, top: 6, bottom: -3, near: .5, far: 20 });
    keyLight.shadow.bias = -.001; keyLight.shadow.normalBias = .03; scene.add(keyLight);
    world.root.traverse(object => { if (object.isMesh && !object.material.transparent) { object.receiveShadow = true; object.castShadow = object.position.length() < 3 && object.geometry.type !== "PlaneGeometry"; } });
    canvas.setAttribute("aria-label", world.label);
    const ambience = { exposure: .55, approach: 1 };
    const view = { zoom: 1, yaw: 0, zoomTarget: 1, yawTarget: 0, distance: 6.7, destinationDistance: 6.7 };
    let travelStart = null, traversed = false, awakeUntil = 0;
    const entry = gsap.matchMedia();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pointerTarget = new THREE.Vector2();
    const pointerSmooth = new THREE.Vector2();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = null, previous = 0, time = 0, hovered = false, press = null, dragAngle = null, dragTone = 0;
    function schedule() {
      if (frame === null && !disposed && !document.hidden) frame = requestAnimationFrame(render);
    }
    function render(now) {
      frame = null;
      if (disposed) return;
      const delta = previous ? Math.min((now - previous) / 1000, .25) : .016;
      if (!motion.matches && previous && now - previous < 30) { schedule(); return; }
      previous = now;
      if (!motion.matches) time += delta;
      if (motion.matches) pointerSmooth.copy(pointerTarget);
      else {
        pointerSmooth.x = THREE.MathUtils.damp(pointerSmooth.x, pointerTarget.x, 7, delta);
        pointerSmooth.y = THREE.MathUtils.damp(pointerSmooth.y, pointerTarget.y, 7, delta);
      }
      world.tick(time, delta, dragAngle === null ? live.current.state : { ...live.current.state, previewAngle: dragAngle }, motion.matches, hovered, pointerSmooth);
      view.zoom = motion.matches ? view.zoomTarget : THREE.MathUtils.damp(view.zoom, view.zoomTarget, 5, delta);
      view.yaw = motion.matches ? view.yawTarget : THREE.MathUtils.damp(view.yaw, view.yawTarget, 5, delta);
      if (live.current.travelling && travelStart === null) travelStart = now;
      const travel = travelStart === null ? 0 : motion.matches ? 1 : THREE.MathUtils.smoothstep(now - travelStart, 0, 900);
      const distance = THREE.MathUtils.lerp(view.distance * view.zoom + ambience.approach * 1.3, 2.45, travel);
      // The world passes through the threshold with the camera. At the last
      // frame its relative framing matches the destination's full viewport.
      world.root.position.z = portal ? (2.45 - view.destinationDistance) * travel : 0;
      keyLight.position.z = 4 + world.root.position.z;
      keyLight.target.position.z = world.root.position.z; keyLight.target.updateMatrixWorld();
      camera.position.set(Math.sin(view.yaw) * distance, 2.25, Math.cos(view.yaw) * distance);
      camera.lookAt(0, 1.03, world.root.position.z - .1);
      if (world.gateway && realmFor(chapterId) === "duloc") world.gateway.scale.x = 1 - ambience.approach * .3;
      world.paperFolds?.forEach((fold, index) => { fold.rotation.x = -ambience.approach * Math.PI * .46; fold.rotation.y = (index % 2 ? 1 : -1) * .12; });
      renderer.toneMappingExposure = ambience.exposure;
      renderer.render(scene, camera);
      if (travel === 1 && !traversed) { traversed = true; live.current.onTraversed?.(); }
      if (!motion.matches || performance.now() < awakeUntil || (travelStart !== null && !traversed)) schedule();
    }
    function resize() {
      const width = Math.max(container.clientWidth, 1), height = Math.max(container.clientHeight, 1);
      camera.aspect = width / height;
      world.layout?.(camera.aspect < .8);
      const distance = Math.max(6.7, 1.95 / (Math.tan(THREE.MathUtils.degToRad(21)) * camera.aspect));
      view.destinationDistance = Math.min(Math.max(6.7, 1.95 / (Math.tan(THREE.MathUtils.degToRad(21)) * (window.innerWidth / window.innerHeight))), 14);
      view.distance = portal ? Math.max(10.5, Math.min(distance, 16)) : Math.min(distance, 14);
      camera.position.set(0, 2.25, view.distance);
      camera.lookAt(0, 1.03, 0);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(Math.min(window.devicePixelRatio, 2), Math.sqrt(1800000 / (width * height))));
      renderer.setSize(width, height);
      if (world.particles?.material.uniforms.ratio) world.particles.material.uniforms.ratio.value = renderer.getPixelRatio();
      schedule();
    }
    function inspectAction(action) {
      if (action === "closer") view.zoomTarget = Math.max(.78, view.zoomTarget - .11);
      else if (action === "left") view.yawTarget = Math.max(-.2, view.yawTarget - .1);
      else if (action === "right") view.yawTarget = Math.min(.2, view.yawTarget + .1);
      else if (action === "reset") { view.zoomTarget = 1; view.yawTarget = 0; }
      else {
        const found = world.activateDetail(action.replace("detail:", ""));
        if (found) { setDetail(found.phrase); live.current.onPreviewSound?.(found.sound); }
      }
      awakeUntil = performance.now() + 2200; schedule();
    }
    inspect.current = inspectAction;
    function act(action) { if (String(action).startsWith("detail:")) inspectAction(action); else live.current.onAction?.(action); }
    function followPointer(event) {
      const bounds = canvas.getBoundingClientRect();
      pointerTarget.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
      schedule();
    }
    function hit(event) {
      const bounds = canvas.getBoundingClientRect();
      pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
      pointerTarget.copy(pointer);
      raycaster.setFromCamera(pointer, camera);
      const intersection = raycaster.intersectObjects(world.interactive, true).find(({ object }) => {
        for (let ancestor = object; ancestor; ancestor = ancestor.parent) {
          if (!ancestor.visible) return false;
        }
        return true;
      });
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
        act(dx > 0 ? "right" : "left");
      } else if (Math.hypot(dx, dy) < 12 && press.action && hit(event) === press.action) {
        act(press.action === "mirror" ? "right" : press.action);
      }
      press = null;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      schedule();
    }
    function cancel() { press = null; dragAngle = null; dragTone = 0; schedule(); }
    function leave() { hovered = false; pointerTarget.set(0, 0); canvas.dataset.cursor = ""; schedule(); }
    function stopFrame() {
      if (frame === null) return;
      cancelAnimationFrame(frame);
      frame = null;
    }
    function visibility() { previous = 0; if (document.hidden) stopFrame(); else schedule(); }
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", cancel);
    canvas.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", visibility);
    motion.addEventListener("change", schedule);
    const chamber = container.closest(".level-chamber");
    chamber?.addEventListener("pointermove", followPointer, { passive: true });
    refresh.current = schedule;
    entry.add("(prefers-reduced-motion: no-preference)", () => {
      if (arrivedByPortal) { ambience.exposure = 1.15; ambience.approach = 0; schedule(); }
      else gsap.fromTo(ambience, { exposure: .55, approach: 1 }, { exposure: 1.15, approach: 0, duration: 1.3, ease: "power1.out", onUpdate: schedule });
    });
    entry.add("(prefers-reduced-motion: reduce)", () => { ambience.exposure = 1.15; ambience.approach = 0; schedule(); });
    resize();
    return () => {
      disposed = true;
      refresh.current = () => {};
      inspect.current = () => {};
      stopFrame();
      entry.revert();
      observer.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", visibility);
      motion.removeEventListener("change", schedule);
      chamber?.removeEventListener("pointermove", followPointer);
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
      scene.clear();
      keyLight.shadow.map?.dispose();
      renderer.setAnimationLoop(null);
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [chapterId, portal, arrivedByPortal]);

  return <div className="chapter-world" data-realm={realm}>
    <div className="chapter-canvas" ref={host} />
    {unavailable && <p className="scene-fallback" role="status">La visión del lugar no pudo aparecer. Podés resolver su secreto con los controles del pergamino.</p>}
    {!portal && <details className="realm-inspection">
      <summary>Mirar alrededor</summary>
      <div className="realm-view-controls" role="group" aria-label="Inspeccionar el escenario">
        <button type="button" onClick={() => inspect.current("left")} aria-label="Mirar hacia la izquierda">←</button>
        <button type="button" onClick={() => inspect.current("closer")}>Acercar</button>
        <button type="button" onClick={() => inspect.current("right")} aria-label="Mirar hacia la derecha">→</button>
        <button type="button" onClick={() => inspect.current("reset")}>Vista inicial</button>
      </div>
      <div className="realm-detail-controls" role="group" aria-label="Detalles opcionales del reino">{details.map(([id, name]) => <button type="button" key={id} onClick={() => inspect.current(`detail:${id}`)}>{name}</button>)}</div>
      <p role="status">{detail || "Los pequeños rastros también tienen memoria."}</p>
    </details>}
  </div>;
}
