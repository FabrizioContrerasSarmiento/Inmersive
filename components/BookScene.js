"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

// Both images are drawn here: no model, texture, font or audio is downloaded.
function makeBookTexture(kind) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext("2d");
  const cover = kind === "cover";
  ctx.fillStyle = cover ? "#243425" : "#d9c395";
  ctx.fillRect(0, 0, 512, 768);
  for (let i = 0; i < 6500; i += 1) {
    ctx.fillStyle = i % 2 ? "rgba(0,0,0,.035)" : "rgba(255,239,183,.045)";
    ctx.fillRect(Math.random() * 512, Math.random() * 768, 2, 3);
  }
  ctx.strokeStyle = cover ? "#b59954" : "#8b7248";
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 30, 456, 708);
  ctx.lineWidth = 1;
  ctx.strokeRect(38, 40, 436, 688);
  ctx.textAlign = "center";
  ctx.fillStyle = cover ? "#e4cb87" : "#40321e";
  if (cover) {
    ctx.font = "30px Georgia, serif";
    ctx.fillText("EL LIBRO DE LOS", 256, 365);
    ctx.font = "54px Georgia, serif";
    ctx.fillText("CUENTOS", 256, 430);
    ctx.font = "italic 22px Georgia, serif";
    ctx.fillText("del reino", 256, 475);
    ctx.font = "21px Georgia, serif";
    ctx.fillText("✦", 256, 590);
  } else {
    ctx.setLineDash([9, 11]);
    ctx.strokeRect(140, 170, 292, 390);
    ctx.font = "24px Georgia, serif";
    ctx.fillText("Aquí falta", 288, 335);
    ctx.fillText("una página", 288, 375);
    ctx.font = "italic 19px Georgia, serif";
    ctx.fillText("El cuento te necesita.", 288, 460);
    ctx.font = "20px Georgia, serif";
    ctx.fillText("Tres páginas huyeron.", 288, 590);
    ctx.fillText("El reino perdió su final.", 288, 625);
    ctx.setLineDash([]);
    ctx.font = "18px Georgia, serif";
    ctx.fillText("I", 256, 684);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeTableTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#30251b";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2200; i += 1) {
    ctx.strokeStyle = i % 2 ? "rgba(150,107,57,.12)" : "rgba(0,0,0,.12)";
    const y = Math.random() * 512;
    const x = Math.random() * 512;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 35, y - 3, x + 80, y + 3, x + 180, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#0c0c08";
  for (const y of [0, 128, 256, 384]) ctx.fillRect(0, y, 512, 3);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  return texture;
}

function createOpeningSound() {
  let context;
  let enabled = false;
  let disposed = false;
  const nodes = new Set();

  async function enable(value) {
    enabled = value;
    if (!value) {
      for (const node of nodes) {
        if (node.stop) { try { node.stop(); } catch { /* Already stopped. */ } }
        node.disconnect();
      }
      nodes.clear();
      return true;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) { enabled = false; return false; }
    try {
      context ??= new AudioContext();
      await context.resume();
      return !disposed;
    } catch { enabled = false; return false; }
  }

  async function play() {
    if (!enabled || disposed) return;
    if (!await enable(true) || !enabled || disposed) return;
    const now = context.currentTime;
    // A quiet paper rustle under three short, warm notes.
    const buffer = context.createBuffer(1, context.sampleRate * 0.35, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    const paper = context.createBufferSource();
    paper.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1400;
    const rustle = context.createGain();
    rustle.gain.setValueAtTime(0, now);
    rustle.gain.linearRampToValueAtTime(0.035, now + 0.06);
    rustle.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    paper.connect(filter).connect(rustle).connect(context.destination);
    for (const node of [paper, filter, rustle]) nodes.add(node);
    paper.onended = () => { for (const node of [paper, filter, rustle]) { node.disconnect(); nodes.delete(node); } };
    paper.start(now);
    for (const [index, frequency] of [392, 587.33, 784].entries()) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + index * 0.085;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.025, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);
      oscillator.connect(gain).connect(context.destination);
      nodes.add(oscillator); nodes.add(gain);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); nodes.delete(oscillator); nodes.delete(gain); };
      oscillator.start(start);
      oscillator.stop(start + 0.8);
    }
  }

  return {
    enable, play,
    dispose() {
      disposed = true;
      void enable(false);
      if (context && context.state !== "closed") void context.close().catch(() => {});
    },
  };
}

export default function BookScene({ onOpened }) {
  const mountRef = useRef(null);
  const controllerRef = useRef(null);
  const onOpenedRef = useRef(onOpened);
  const [phase, setPhase] = useState("closed");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundUnavailable, setSoundUnavailable] = useState(false);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => { onOpenedRef.current = onOpened; }, [onOpened]);

  useEffect(() => {
    const mount = mountRef.current;
    const sound = createOpeningSound();
    let disposed = false;
    let requested = false;
    let completed = false;
    function finishOpening() {
      if (completed || disposed) return;
      completed = true;
      setPhase("open");
      onOpenedRef.current?.(true);
    }
    async function toggleSound(value) {
      const available = await sound.enable(value);
      if (disposed) return;
      setSoundEnabled(value && available);
      setSoundUnavailable(!available);
    }
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      // The same action remains available when the device cannot create WebGL.
      queueMicrotask(() => { if (!disposed) setRenderError(true); });
      controllerRef.current = {
        open() { if (!requested) { requested = true; void sound.play(); finishOpening(); } },
        toggleSound,
      };
      return () => { disposed = true; controllerRef.current = null; sound.dispose(); };
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
    const book = new THREE.Group();
    scene.add(book);
    const leather = new THREE.MeshStandardMaterial({ color: "#293325", roughness: 0.86, metalness: 0.05, emissive: "#627033", emissiveIntensity: 0 });
    const gold = new THREE.MeshStandardMaterial({ color: "#d8b35f", roughness: 0.34, metalness: 0.68, emissive: "#bc8a2e", emissiveIntensity: 0.08 });
    const parchment = new THREE.MeshStandardMaterial({ color: "#e6d1a0", roughness: 0.93 });
    const pageEdge = new THREE.MeshStandardMaterial({ color: "#c2ab7b", roughness: 1 });
    const textures = [makeBookTexture("cover"), makeBookTexture("page"), makeTableTexture()];
    const table = new THREE.Mesh(new THREE.PlaneGeometry(35, 35), new THREE.MeshStandardMaterial({ map: textures[2], color: "#625c48", roughness: 1 }));
    table.position.z = -0.95;
    scene.add(table);
    const pageGlow = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { strength: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float strength;
        void main() { float a = pow(max(0.0, 1.0 - length((vUv - 0.5) * 2.0)), 3.0);
          gl_FragColor = vec4(1.0, 0.65, 0.18, a * strength); }`,
    }));
    pageGlow.position.z = -0.7;
    scene.add(pageGlow);
    const coverPrint = new THREE.MeshStandardMaterial({ map: textures[0], roughness: 0.86 });
    const pagePrint = new THREE.MeshStandardMaterial({ map: textures[1], roughness: 0.95, emissive: "#b57c26", emissiveIntensity: 0 });
    const lining = new THREE.MeshStandardMaterial({ color: "#b8a170", roughness: 1 });
    const ribbonMaterial = new THREE.MeshStandardMaterial({ color: "#693c2d", roughness: 1 });

    function box(parent, width, height, depth, material, x, y, z) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    }
    box(book, 2.26, 3.1, 0.11, leather, 0, 0, -0.32); // Back cover.
    box(book, 0.15, 3.08, 0.64, leather, -1.08, 0, 0); // Spine.
    for (const y of [-1.15, -0.8, 0.8, 1.15]) box(book, 0.17, 0.055, 0.67, gold, -1.08, y, 0);
    for (let index = 0; index < 20; index += 1) {
      box(book, 2.06 - (index % 3) * 0.008, 2.89, 0.02, index % 3 ? parchment : pageEdge, 0.015, 0, -0.24 + index * 0.025);
    }
    const page = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 2.88), pagePrint);
    page.position.set(0.015, 0, 0.252);
    book.add(page);
    // A jagged strip left at the binding makes the missing first leaf tangible.
    const torn = new THREE.Shape();
    torn.moveTo(-1, -1.43); torn.lineTo(-1, 1.43); torn.lineTo(-0.42, 1.43);
    for (let i = 0; i <= 22; i += 1) torn.lineTo(-0.57 + Math.sin(i * 2.4) * 0.11, 1.4 - i * 0.127);
    torn.lineTo(-0.45, -1.43); torn.closePath();
    const tornPage = new THREE.Mesh(new THREE.ShapeGeometry(torn), parchment);
    tornPage.position.z = 0.268;
    book.add(tornPage);
    box(book, 0.16, 0.65, 0.012, ribbonMaterial, 0.55, -1.56, -0.23);

    const hinge = new THREE.Group();
    hinge.position.set(-1.13, 0, 0.33);
    book.add(hinge);
    box(hinge, 2.26, 3.1, 0.1, leather, 1.13, 0, 0);
    box(hinge, 2.06, 2.88, 0.012, lining, 1.13, 0, -0.058);
    const cover = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 3), coverPrint);
    cover.position.set(1.13, 0, 0.052);
    hinge.add(cover);
    for (const x of [0.12, 2.14]) box(hinge, 0.027, 2.88, 0.023, gold, x, 0, 0.07);
    for (const y of [-1.44, 1.44]) box(hinge, 2.04, 0.027, 0.023, gold, 1.13, y, 0.07);
    for (const x of [0.2, 2.06]) for (const y of [-1.32, 1.32]) {
      const corner = box(hinge, 0.13, 0.13, 0.035, gold, x, y, 0.082);
      corner.rotation.z = Math.PI / 4;
    }
    const seal = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.013, 8, 48), gold);
    seal.position.set(1.13, 0.76, 0.08);
    hinge.add(seal);
    const seed = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), gold);
    seed.scale.set(0.65, 1.45, 0.2);
    seed.position.set(1.13, 0.76, 0.1);
    hinge.add(seed);

    scene.add(new THREE.HemisphereLight("#fff0ce", "#263a25", 2.1));
    const keyLight = new THREE.DirectionalLight("#ffdfa0", 3.2);
    keyLight.position.set(-3, 4, 6);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight("#dfc27f", 28, 15);
    rimLight.position.set(3, 0.5, 3);
    scene.add(rimLight);

    const dustGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(70 * 3);
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = (Math.random() - 0.5) * 6.5;
      positions[i + 1] = (Math.random() - 0.5) * 4.2;
      positions[i + 2] = (Math.random() - 0.5) * 2;
    }
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dustMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { pixelRatio: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: `uniform float pixelRatio;
        void main() { vec4 p = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * p;
          gl_PointSize = min(9.0 * pixelRatio, 22.0 * pixelRatio / -p.z); }`,
      fragmentShader: `void main() { float d = length(gl_PointCoord - vec2(0.5));
        float alpha = (1.0 - smoothstep(0.05, 0.5, d)) * 0.48;
        gl_FragColor = vec4(0.91, 0.73, 0.35, alpha); }`,
    });
    const dust = new THREE.Points(dustGeometry, dustMaterial);
    scene.add(dust);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;
    let frameId = null;
    let lastTime = null;
    let elapsed = 0;
    let progress = 0;
    let hovered = false;
    let pointerStart = null;
    const pointer = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();

    function schedule() {
      if (!disposed && frameId === null && !document.hidden) frameId = requestAnimationFrame(animate);
    }
    function animate(timestamp) {
      frameId = null;
      const delta = lastTime === null ? 0 : Math.min((timestamp - lastTime) / 1000, 0.05);
      lastTime = timestamp;
      elapsed += delta;
      if (requested) progress = reducedMotion ? 1 : Math.min(1, progress + delta / 1.35);
      const eased = progress * progress * (3 - 2 * progress);
      hinge.rotation.y = -Math.PI * 0.88 * eased;
      // Portrait framing follows the surviving page rather than shrinking the spread.
      const portrait = camera.aspect < 0.95;
      book.scale.x = Math.min(1, camera.aspect / 0.68);
      book.position.set(portrait ? 0 : eased * 0.96, reducedMotion ? 0 : Math.sin(elapsed * 0.8) * 0.035, 0);
      camera.position.z = portrait ? 5.9 : 5.9 + eased * Math.max(0, 2.4 / (Math.tan(THREE.MathUtils.degToRad(19)) * camera.aspect) - 5.9);
      pageGlow.material.uniforms.strength.value = eased * 0.5;
      pagePrint.emissiveIntensity = eased * 0.16;
      book.rotation.set(-0.22 + eased * 0.1, -0.48 + eased * 0.42, reducedMotion ? -0.04 : -0.04 + Math.sin(elapsed * 0.5) * 0.012);
      leather.emissiveIntensity = hovered && !requested ? 0.18 : 0;
      gold.emissiveIntensity = hovered && !requested ? 0.35 : 0.08;
      if (!reducedMotion) dust.rotation.z = Math.sin(elapsed * 0.12) * 0.08;
      else dust.rotation.z = 0;
      renderer.render(scene, camera);
      // React is notified only once the open pose has actually been rendered.
      if (progress === 1) finishOpening();
      if (!reducedMotion || (requested && !completed)) schedule();
    }
    function resize() {
      const { width, height } = mount.getBoundingClientRect();
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio, 2);
      renderer.setPixelRatio(ratio);
      dustMaterial.uniforms.pixelRatio.value = ratio;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // The initial cover fills roughly eighty percent of the viewport height.
      camera.position.set(0, 0.05, 5.9);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      schedule();
    }
    function intersects(event) {
      const rect = canvas.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObject(book, true).length > 0;
    }
    function requestOpen() {
      if (requested || disposed) return;
      requested = true;
      setPhase("opening");
      canvas.style.cursor = "default";
      void sound.play();
      schedule();
    }
    function move(event) {
      hovered = !requested && intersects(event);
      canvas.style.cursor = hovered ? "pointer" : "default";
      schedule();
    }
    function leave() { hovered = false; pointerStart = null; canvas.style.cursor = "default"; schedule(); }
    function down(event) {
      if (event.isPrimary && event.button === 0 && intersects(event)) pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    }
    function up(event) {
      if (pointerStart && event.pointerId === pointerStart.id && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) < 8 && intersects(event)) requestOpen();
      pointerStart = null;
    }
    function motionChanged(event) { reducedMotion = event.matches; lastTime = null; schedule(); }
    function visibilityChanged() {
      lastTime = null;
      if (document.hidden) { cancelAnimationFrame(frameId); frameId = null; }
      else schedule();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointercancel", leave);
    motionQuery.addEventListener("change", motionChanged);
    document.addEventListener("visibilitychange", visibilityChanged);
    controllerRef.current = { open: requestOpen, toggleSound };
    resize();

    return () => {
      disposed = true;
      controllerRef.current = null;
      cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointercancel", leave);
      motionQuery.removeEventListener("change", motionChanged);
      document.removeEventListener("visibilitychange", visibilityChanged);
      const geometries = new Set();
      const materials = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      sound.dispose();
    };
  }, []);

  return (
    <div className="book-scene" data-book-state={phase}>
      <div ref={mountRef} className="book-stage" role="img" aria-label={phase === "open" ? "El Libro de los Cuentos abierto: una hoja rasgada revela una página perdida." : "Libro de cuero verde oscuro, páginas de pergamino y adornos dorados."} />
      {renderError && <p className="book-fallback">La vista encantada no está disponible. Podés abrir el libro con el botón.</p>}
      <p className="book-caption" role="status">{phase === "open" ? "Tres páginas huyeron. El reino perdió su final." : phase === "opening" ? "El libro revela su secreto…" : "Tocá el libro para comenzar"}</p>
      <div className="book-controls">
        <button className="book-open-button" disabled={phase !== "closed"} onClick={() => controllerRef.current?.open()}>{phase === "closed" ? "Abrir el libro" : phase === "opening" ? "Abriendo el libro…" : "Libro abierto"}</button>
        <button className="book-sound-button" aria-pressed={soundEnabled} onClick={() => controllerRef.current?.toggleSound(!soundEnabled)}>{soundEnabled ? "Desactivar sonido" : "Activar sonido"}</button>
      </div>
      {soundUnavailable && <p className="microcopy" role="status">El sonido no está disponible en este navegador.</p>}
    </div>
  );
}
