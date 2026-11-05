"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import { useNarrative } from "@/components/NarrativeRuntime";

const SPREADS = ["/spread-01.png", "/spread-02.png", "/spread-03.png", "/spread-04.png"];
const LAST_SPREAD = SPREADS.length - 1;
const COVER_OPEN_ANGLE = -Math.PI;
const PAGE_TURN_ANGLE = -Math.PI;
const clampSpread = (index) => Math.max(0, Math.min(LAST_SPREAD, index));

function makeBookTexture(kind) {
  const canvas = document.createElement("canvas");
  canvas.width = kind === "table" ? 512 : 512;
  canvas.height = kind === "table" ? 512 : 768;
  const ctx = canvas.getContext("2d");
  const cover = kind === "cover";
  ctx.fillStyle = kind === "table" ? "#30251b" : cover ? "#243425" : "#d9c395";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const marks = kind === "table" ? 2200 : 6500;
  for (let index = 0; index < marks; index += 1) {
    if (kind === "table") {
      ctx.strokeStyle = index % 2 ? "rgba(150,107,57,.12)" : "rgba(0,0,0,.12)";
      const y = Math.random() * 512, x = Math.random() * 512;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 35, y - 3, x + 80, y + 3, x + 180, y); ctx.stroke();
    } else {
      ctx.fillStyle = index % 2 ? "rgba(0,0,0,.035)" : "rgba(255,239,183,.045)";
      ctx.fillRect(Math.random() * 512, Math.random() * 768, 2, 3);
    }
  }
  if (kind !== "table") {
    ctx.strokeStyle = cover ? "#b59954" : "#8b7248"; ctx.lineWidth = 3; ctx.strokeRect(28, 30, 456, 708);
    ctx.lineWidth = 1; ctx.strokeRect(38, 40, 436, 688);
  } else {
    ctx.fillStyle = "#0c0c08";
    for (const y of [0, 128, 256, 384]) ctx.fillRect(0, y, 512, 3);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  if (kind === "table") { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(6, 6); }
  return texture;
}

function makeSpreadPair(image, renderer) {
  const width = Math.floor(image.naturalWidth / 2);
  const height = image.naturalHeight;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
  return [0, width].map((sourceX) => {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    canvas.getContext("2d").drawImage(image, sourceX, 0, width, height, 0, 0, width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = anisotropy;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  });
}

function makeHotspotMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { strength: { value: 0 } },
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 vUv;uniform float strength;void main(){
      vec2 p=abs(vUv-.5)*2.;float shape=1.-smoothstep(.72,1.,max(p.x,p.y));
      float glow=(1.-smoothstep(.12,.86,length(p*vec2(1.,2.1))))*.45+shape*.2;
      gl_FragColor=vec4(1.,.69,.2,glow*strength);
    }`,
  });
}

export default function BookScene({ onOpened, recoveredCount = 0, reader = false, startClosed = false, initialSpread = 0, mapDestination = "/mapa" }) {
  const mountRef = useRef(null);
  const controllerRef = useRef(null);
  const onOpenedRef = useRef(onOpened);
  const coverLabel = useRef(null);
  const initiallyOpen = reader && !startClosed;
  const [phase, setPhase] = useState(initiallyOpen ? "open" : "closed");
  const [pageStore] = useState(() => {
    let index = clampSpread(initialSpread);
    const listeners = new Set();
    return {
      getSnapshot: () => index,
      subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
      set: (next) => { const value = clampSpread(next); if (value !== index) { index = value; listeners.forEach((listener) => listener()); } },
    };
  });
  const spread = useSyncExternalStore(pageStore.subscribe, pageStore.getSnapshot, pageStore.getSnapshot);
  const [texturesReady, setTexturesReady] = useState(false);
  const [textureError, setTextureError] = useState(false);
  const [renderError, setRenderError] = useState(false);
  const { navigate, playSound } = useNarrative();
  const playRef = useRef(playSound), navigateRef = useRef(navigate);
  const mapDestinationRef = useRef(mapDestination);

  useEffect(() => { playRef.current = playSound; navigateRef.current = navigate; }, [playSound, navigate]);
  useEffect(() => { mapDestinationRef.current = mapDestination; }, [mapDestination]);
  useEffect(() => { onOpenedRef.current = onOpened; }, [onOpened]);

  useEffect(() => {
    const mount = mountRef.current;
    let disposed = false, requested = initiallyOpen, completed = initiallyOpen;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); }
    catch {
      queueMicrotask(() => { if (!disposed) setRenderError(true); });
      controllerRef.current = { open() { if (!requested) { requested = true; playRef.current("bookOpen"); setPhase("open"); onOpenedRef.current?.(true); } } };
      return () => { disposed = true; controllerRef.current = null; };
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
    const book = new THREE.Group(); scene.add(book);
    const leather = new THREE.MeshStandardMaterial({ color: "#293325", roughness: 0.86, metalness: 0.05, emissive: "#627033", emissiveIntensity: 0 });
    const gold = new THREE.MeshStandardMaterial({ color: "#d8b35f", roughness: 0.34, metalness: 0.68, emissive: "#bc8a2e", emissiveIntensity: 0.08 });
    const parchment = new THREE.MeshStandardMaterial({ color: "#e6d1a0", roughness: 0.93 });
    const pageEdge = new THREE.MeshStandardMaterial({ color: "#c2ab7b", roughness: 1 });
    const textures = [makeBookTexture("cover"), makeBookTexture("page"), makeBookTexture("table")];
    const spreadTextures = [];
    const table = new THREE.Mesh(new THREE.PlaneGeometry(35, 35), new THREE.MeshStandardMaterial({ map: textures[2], color: "#625c48", roughness: 1 }));
    table.position.z = -0.95; scene.add(table);
    const pageGlow = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { strength: { value: 0 } },
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: "varying vec2 vUv;uniform float strength;void main(){float a=pow(max(0.,1.-length((vUv-.5)*2.)),3.);gl_FragColor=vec4(1.,.65,.18,a*strength);}",
    }));
    pageGlow.position.z = -0.7; scene.add(pageGlow);
    const coverPrint = new THREE.MeshStandardMaterial({ map: textures[0], roughness: 0.86 });
    const loadingMap = textures[1];
    const leftPrint = new THREE.MeshStandardMaterial({ map: loadingMap, roughness: 0.9, side: THREE.FrontSide });
    const rightPrint = new THREE.MeshStandardMaterial({ map: loadingMap, roughness: 0.9, side: THREE.FrontSide });
    const lining = new THREE.MeshStandardMaterial({ color: "#b8a170", roughness: 1 });
    const ribbonMaterial = new THREE.MeshStandardMaterial({ color: "#693c2d", roughness: 1 });

    function box(parent, width, height, depth, material, x, y, z) {
      const object = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
      object.position.set(x, y, z); parent.add(object); return object;
    }
    box(book, 2.26, 3.1, 0.11, leather, 0, 0, -0.32);
    box(book, 0.15, 3.08, 0.64, leather, -1.08, 0, 0);
    for (const y of [-1.15, -0.8, 0.8, 1.15]) box(book, 0.17, 0.055, 0.67, gold, -1.08, y, 0);
    for (let index = 0; index < 20; index += 1) box(book, 2.1 - (index % 3) * 0.008, 2.86, 0.02, index % 3 ? parchment : pageEdge, 0.015, 0, -0.24 + index * 0.025);

    const pageGeometry = new THREE.PlaneGeometry(2.1, 2.8);
    const leftGeometry = pageGeometry.clone();
    const rightPage = new THREE.Mesh(pageGeometry, rightPrint); rightPage.position.set(0.015, 0, 0.265); book.add(rightPage);
    box(book, 0.16, 0.65, 0.012, ribbonMaterial, 0.55, -1.56, -0.23);

    const hinge = new THREE.Group(); hinge.position.set(-1.13, 0, 0.33); book.add(hinge);
    box(hinge, 2.26, 3.1, 0.1, leather, 1.13, 0, 0);
    box(hinge, 2.12, 2.86, 0.012, lining, 1.13, 0, -0.058);
    const leftPage = new THREE.Mesh(leftGeometry, leftPrint); leftPage.position.set(1.13, 0, -0.071); leftPage.rotation.y = Math.PI; hinge.add(leftPage);
    const cover = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 3), coverPrint); cover.position.set(1.13, 0, 0.052); hinge.add(cover);
    for (const x of [0.12, 2.14]) box(hinge, 0.027, 2.88, 0.023, gold, x, 0, 0.07);
    for (const y of [-1.44, 1.44]) box(hinge, 2.04, 0.027, 0.023, gold, 1.13, y, 0.07);
    for (const x of [0.2, 2.06]) for (const y of [-1.32, 1.32]) { const corner = box(hinge, 0.13, 0.13, 0.035, gold, x, y, 0.082); corner.rotation.z = Math.PI / 4; }
    const seal = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.013, 8, 48), gold); seal.position.set(1.13, 0.76, 0.08); hinge.add(seal);
    const seed = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), gold); seed.scale.set(0.65, 1.45, 0.2); seed.position.set(1.13, 0.76, 0.1); hinge.add(seed);

    const turnPivot = new THREE.Group(); turnPivot.position.set(-1.035, 0, 0.295); turnPivot.visible = false; book.add(turnPivot);
    const turnFrontMaterial = new THREE.MeshStandardMaterial({ map: loadingMap, roughness: 0.9, side: THREE.FrontSide });
    const turnBackMaterial = new THREE.MeshStandardMaterial({ map: loadingMap, roughness: 0.9, side: THREE.BackSide });
    const turnFrontGeometry = pageGeometry.clone();
    const turnBackGeometry = pageGeometry.clone();
    const backUvs = turnBackGeometry.getAttribute("uv");
    // Looking at a plane from behind reverses its horizontal axis. Give the
    // reverse its own UVs so the next/previous page remains readable mid-turn.
    for (let index = 0; index < backUvs.count; index += 1) backUvs.setX(index, 1 - backUvs.getX(index));
    backUvs.needsUpdate = true;
    const turningFront = new THREE.Mesh(turnFrontGeometry, turnFrontMaterial);
    const turningBack = new THREE.Mesh(turnBackGeometry, turnBackMaterial);
    turningFront.position.x = 1.05; turningBack.position.x = 1.05;
    turnPivot.add(turningFront, turningBack);

    function hotspot(action, width, height, x, y) {
      const material = makeHotspotMaterial();
      const object = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
      object.position.set(x, y, 0.028); object.renderOrder = 8; object.userData.action = action; object.visible = false; rightPage.add(object);
      return object;
    }
    const enterHotspot = hotspot("enter", 1.08, 0.34, 0.2, -0.54);
    const mapHotspot = hotspot("map", 1.02, 0.3, -0.02, -0.16);
    const hotspots = [enterHotspot, mapHotspot];

    scene.add(new THREE.HemisphereLight("#fff0ce", "#263a25", 2.1));
    const keyLight = new THREE.DirectionalLight("#ffdfa0", 3.2); keyLight.position.set(-3, 4, 6); scene.add(keyLight);
    const rimLight = new THREE.PointLight("#dfc27f", 28, 15); rimLight.position.set(3, 0.5, 3); scene.add(rimLight);
    const dustGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(70 * 3);
    for (let index = 0; index < positions.length; index += 3) { positions[index] = (Math.random() - 0.5) * 6.5; positions[index + 1] = (Math.random() - 0.5) * 4.2; positions[index + 2] = (Math.random() - 0.5) * 2; }
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dustMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { pixelRatio: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: "uniform float pixelRatio;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(9.*pixelRatio,22.*pixelRatio/-p.z);}",
      fragmentShader: "void main(){float d=length(gl_PointCoord-vec2(.5));float a=(1.-smoothstep(.05,.5,d))*.48;gl_FragColor=vec4(.91,.73,.35,a);}",
    });
    const dust = new THREE.Points(dustGeometry, dustMaterial); scene.add(dust);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches, frameId = null, lastTime = null, elapsed = 0;
    let progress = initiallyOpen ? 1 : 0, hoveredAction = "", pointerStart = null, soundStep = initiallyOpen ? 3 : 0, turn = null, loaded = false;
    const aim = new THREE.Vector2(), tilt = new THREE.Vector2(), still = new THREE.Vector2(), pointer = new THREE.Vector2(), raycaster = new THREE.Raycaster();

    function schedule() { if (!disposed && frameId === null && !document.hidden) frameId = requestAnimationFrame(animate); }
    function setMaterialMap(material, texture) { material.map = texture || loadingMap; material.needsUpdate = true; }
    function syncHotspots() {
      enterHotspot.visible = loaded && completed && !turn && pageStore.getSnapshot() === 0;
      mapHotspot.visible = loaded && completed && !turn && pageStore.getSnapshot() === 3;
      canvas.dataset.cursor = ""; canvas.style.cursor = "default"; hoveredAction = "";
      canvas.parentElement?.setAttribute("aria-label", `Libro abierto, apertura ${pageStore.getSnapshot() + 1} de 4.`);
    }
    function applySpread(index) {
      const next = clampSpread(index);
      const pair = spreadTextures[next];
      setMaterialMap(leftPrint, pair?.[0]); setMaterialMap(rightPrint, pair?.[1]);
      pageStore.set(next); syncHotspots(); schedule();
    }
    function finishOpening() {
      if (completed || disposed) return;
      completed = true; setPhase("open"); syncHotspots(); onOpenedRef.current?.(true);
    }
    function finishTurn(activeTurn) {
      if (turn !== activeTurn || disposed) return;
      turn = null;
      turnPivot.visible = false;
      turnPivot.rotation.set(0, 0, 0);
      applySpread(activeTurn.destination);
      setPhase("open");
    }
    function startTurn(requestedDirection) {
      const direction = Math.sign(requestedDirection);
      if (direction !== -1 && direction !== 1) return false;
      const currentSpread = pageStore.getSnapshot();
      const destination = currentSpread + direction;
      if (!loaded || !completed || turn || destination < 0 || destination > LAST_SPREAD) return false;
      turn = { direction, destination, progress: 0, duration: 0.82 };
      pointerStart = null; hoveredAction = ""; canvas.style.cursor = "default"; canvas.dataset.cursor = "";
      playRef.current("page"); hotspots.forEach((object) => { object.visible = false; });
      const current = spreadTextures[currentSpread], next = spreadTextures[destination];
      if (direction > 0) {
        setMaterialMap(rightPrint, next[1]); setMaterialMap(turnFrontMaterial, current[1]); setMaterialMap(turnBackMaterial, next[0]); turnPivot.rotation.y = 0;
      } else {
        setMaterialMap(leftPrint, next[0]); setMaterialMap(turnFrontMaterial, next[1]); setMaterialMap(turnBackMaterial, current[0]); turnPivot.rotation.y = PAGE_TURN_ANGLE;
      }
      turnPivot.visible = true; setPhase("turning"); schedule();
      return true;
    }
    function activate(action) {
      if (turn || disposed) return;
      if (action === "enter") { if (reader) startTurn(1); else navigateRef.current("/prologo"); }
      if (action === "map") navigateRef.current(mapDestinationRef.current);
    }
    function highlight(action, active) { if (turn) return; hoveredAction = active ? action : ""; canvas.style.cursor = active ? "pointer" : "default"; canvas.dataset.cursor = active ? "VIAJAR" : ""; schedule(); }
    function requestOpen() {
      if (requested || disposed) return;
      requested = true; setPhase("opening"); canvas.dataset.cursor = ""; canvas.style.cursor = "default";
      if (reducedMotion) { soundStep = 3; playRef.current("bookOpen"); } else playRef.current("cover"); schedule();
    }

    const labelPoint = new THREE.Vector3();
    function placeLabel(element, object, x, y, z) {
      if (!element) return;
      labelPoint.set(x, y, z); object.localToWorld(labelPoint); labelPoint.project(camera);
      element.style.left = `${(labelPoint.x * 0.5 + 0.5) * mount.clientWidth}px`; element.style.top = `${(-labelPoint.y * 0.5 + 0.5) * mount.clientHeight}px`;
    }
    function animate(timestamp) {
      frameId = null;
      const delta = lastTime === null ? 0 : Math.min((timestamp - lastTime) / 1000, 0.25); lastTime = timestamp; elapsed += delta;
      if (requested) progress = reducedMotion ? 1 : Math.min(1, progress + delta / 1.35);
      if (requested && progress > 0.12 && soundStep < 1) { soundStep = 1; playRef.current("seal"); }
      if (requested && progress > 0.3 && soundStep < 2) { soundStep = 2; playRef.current("bookOpen"); }
      if (requested && progress > 0.7 && soundStep < 3) { soundStep = 3; playRef.current("paper"); }
      const eased = progress * progress * (3 - 2 * progress);
      hinge.rotation.y = COVER_OPEN_ANGLE * eased;
      // The opened cover and the right stack share a print plane. Otherwise the
      // turning sheet passes behind the left print halfway through its arc.
      hinge.position.x = -1.13 + 0.175 * eased;
      hinge.position.z = 0.33 - 0.136 * eased;
      if (turn) {
        const activeTurn = turn;
        activeTurn.progress = reducedMotion ? 1 : Math.min(1, activeTurn.progress + delta / activeTurn.duration);
        const pageEase = activeTurn.progress * activeTurn.progress * (3 - 2 * activeTurn.progress);
        turnPivot.rotation.y = activeTurn.direction > 0 ? PAGE_TURN_ANGLE * pageEase : PAGE_TURN_ANGLE * (1 - pageEase);
        turnPivot.rotation.x = reducedMotion ? 0 : Math.sin(activeTurn.progress * Math.PI) * 0.035;
        if (activeTurn.progress >= 1) finishTurn(activeTurn);
      }
      const portrait = camera.aspect < 0.95;
      book.scale.x = Math.min(1, camera.aspect / 0.68);
      book.position.set(portrait ? 0 : eased * 0.96, reducedMotion ? 0 : Math.sin(elapsed * 0.8) * 0.035, 0);
      camera.position.z = portrait ? 5.9 + Math.max(0, 2.4 / (Math.tan(THREE.MathUtils.degToRad(19)) * camera.aspect) - 5.9) : 5.9;
      tilt.lerp(reducedMotion ? still : aim, Math.min(1, delta * 5));
      pageGlow.position.x = tilt.x * 1.1; pageGlow.position.y = tilt.y * 0.7;
      pageGlow.material.uniforms.strength.value = eased * 0.28 + (hoveredAction ? 0.08 : 0);
      book.rotation.set(-0.22 + eased * 0.1 + tilt.y * 0.035, -0.48 + eased * 0.42 + tilt.x * 0.045, reducedMotion ? -0.04 : -0.04 + Math.sin(elapsed * 0.5) * 0.008);
      rimLight.position.x = 3 + tilt.x * 1.4; rimLight.position.y = 0.5 + tilt.y;
      leather.emissiveIntensity = !requested && hoveredAction ? 0.18 : 0; gold.emissiveIntensity = !requested && hoveredAction ? 0.35 : 0.08;
      for (const object of hotspots) object.material.uniforms.strength.value = THREE.MathUtils.damp(object.material.uniforms.strength.value, hoveredAction === object.userData.action ? 0.55 : 0, 9, delta || 0.016);
      dust.rotation.z = reducedMotion ? 0 : Math.sin(elapsed * 0.12) * 0.08;
      renderer.render(scene, camera); placeLabel(coverLabel.current, hinge, 1.13, -0.15, 0.1);
      if (progress === 1) finishOpening();
      if (!reducedMotion || (requested && !completed) || turn || hoveredAction) schedule();
    }
    function resize() {
      const { width, height } = mount.getBoundingClientRect(); if (!width || !height) return;
      const ratio = Math.min(Math.min(window.devicePixelRatio, 2), Math.sqrt(1800000 / (width * height)));
      renderer.setPixelRatio(ratio); dustMaterial.uniforms.pixelRatio.value = ratio; renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.position.set(0, 0.05, 5.9); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); schedule();
    }
    function point(event) {
      const rect = canvas.getBoundingClientRect(); pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); raycaster.setFromCamera(pointer, camera);
    }
    function hitBook(event) { point(event); return raycaster.intersectObject(book, true).length > 0; }
    function hitHotspot(event) { point(event); return raycaster.intersectObjects(hotspots.filter((object) => object.visible), false)[0]?.object?.userData?.action || ""; }
    function move(event) {
      if (!reducedMotion) { const rect = canvas.getBoundingClientRect(); aim.set(THREE.MathUtils.clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1), THREE.MathUtils.clamp(1 - (event.clientY - rect.top) / rect.height * 2, -1, 1)); }
      const action = turn ? "" : completed ? hitHotspot(event) : !requested && hitBook(event) ? "open" : "";
      highlight(action, Boolean(action)); schedule();
    }
    function leave() { highlight("", false); pointerStart = null; aim.set(0, 0); schedule(); }
    function down(event) {
      if (event.pointerType === "touch") move(event);
      if (turn || !event.isPrimary || event.button !== 0) return;
      const action = completed ? hitHotspot(event) : !requested && hitBook(event) ? "open" : "";
      if (action) pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId, action };
    }
    function up(event) {
      if (turn || !pointerStart || event.pointerId !== pointerStart.id || Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) >= 8) { pointerStart = null; return; }
      const action = completed ? hitHotspot(event) : !requested && hitBook(event) ? "open" : "";
      if (action === pointerStart.action) action === "open" ? requestOpen() : activate(action);
      pointerStart = null;
    }
    function key(event) {
      if (!reader || !completed || turn || event.target.closest("input,textarea,select,[contenteditable]")) return;
      if (event.key === "ArrowRight") { event.preventDefault(); startTurn(1); }
      if (event.key === "ArrowLeft") { event.preventDefault(); startTurn(-1); }
    }
    function motionChanged(event) { reducedMotion = event.matches; lastTime = null; schedule(); }
    function visibilityChanged() { lastTime = null; if (document.hidden) { cancelAnimationFrame(frameId); frameId = null; } else schedule(); }

    const loader = new THREE.ImageLoader();
    Promise.all(SPREADS.map((source) => new Promise((resolve) => loader.load(source, (image) => resolve(makeSpreadPair(image, renderer)), undefined, () => resolve(null))))).then((pairs) => {
      if (disposed) { pairs.flat().filter(Boolean).forEach((texture) => texture.dispose()); return; }
      if (pairs.some((pair) => !pair)) { pairs.flat().filter(Boolean).forEach((texture) => texture.dispose()); setTextureError(true); return; }
      pairs.forEach((pair) => { spreadTextures.push(pair); textures.push(...pair); });
      loaded = true; setTexturesReady(true); applySpread(initialSpread);
    });

    const observer = new ResizeObserver(resize); observer.observe(mount);
    window.addEventListener("resize", resize); window.addEventListener("keydown", key);
    canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointerleave", leave); canvas.addEventListener("pointercancel", leave);
    motionQuery.addEventListener("change", motionChanged); document.addEventListener("visibilitychange", visibilityChanged);
    controllerRef.current = { open: requestOpen, turn: startTurn, activate, highlight };
    if (initiallyOpen) hinge.rotation.y = COVER_OPEN_ANGLE;
    resize();

    return () => {
      disposed = true; controllerRef.current = null; cancelAnimationFrame(frameId); observer.disconnect();
      window.removeEventListener("resize", resize); window.removeEventListener("keydown", key);
      canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("pointercancel", leave);
      motionQuery.removeEventListener("change", motionChanged); document.removeEventListener("visibilitychange", visibilityChanged);
      const geometries = new Set(), materials = new Set();
      scene.traverse((object) => { if (object.geometry) geometries.add(object.geometry); if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => materials.add(material)); });
      geometries.forEach((geometry) => geometry.dispose()); materials.forEach((material) => material.dispose());
      textures.forEach((texture) => { texture.dispose(); if (texture.isCanvasTexture && texture.image) { texture.image.width = 1; texture.image.height = 1; } });
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    };
  }, [initialSpread, initiallyOpen, pageStore, reader]);

  const open = phase === "open" || phase === "turning";
  return <div className="book-scene" data-book-state={phase}>
    <div ref={mountRef} className="book-stage" role="img" aria-label={open ? `Libro abierto, apertura ${spread + 1} de 4.` : "Libro de cuero verde oscuro cerrado."} />
    {!open && !renderError && <div className="book-lettering cover-lettering" ref={coverLabel} aria-hidden="true"><span>El Libro de los</span><strong>Cuentos</strong><em>del reino</em><small className="book-memory">{[0, 1, 2].map((index) => <i key={index} className={index < recoveredCount ? "restored" : ""}>❧</i>)}</small></div>}
    {renderError && <p className="book-fallback">La vista encantada no está disponible.</p>}
    {!open && <><p className="book-caption" role="status">{phase === "opening" ? "El libro revela su secreto…" : "Tocá el libro para comenzar"}</p><div className="book-controls"><button className="book-open-button" data-cursor="ABRIR" aria-label="Abrir el libro" disabled={phase !== "closed"} onClick={() => controllerRef.current?.open()}>{phase === "closed" ? "Abrir el libro" : "Abriendo el libro…"}</button></div></>}
    {reader && open && <nav className="book-navigation" aria-label="Navegación entre aperturas"><button aria-label="Apertura anterior" disabled={!texturesReady || phase === "turning" || spread === 0} onClick={() => controllerRef.current?.turn(-1)}>←</button><button aria-label="Apertura siguiente" disabled={!texturesReady || phase === "turning" || spread === 3} onClick={() => controllerRef.current?.turn(1)}>→</button></nav>}
    {open && texturesReady && spread === 0 && <button className="visually-hidden book-hotspot-accessible" aria-label="Entrar al prólogo" disabled={phase === "turning"} onFocus={() => controllerRef.current?.highlight("enter", true)} onBlur={() => controllerRef.current?.highlight("enter", false)} onClick={() => controllerRef.current?.activate("enter")}>Entrar al prólogo</button>}
    {open && texturesReady && spread === 3 && <button className="visually-hidden book-hotspot-accessible" aria-label="Ver el mapa" disabled={phase === "turning"} onFocus={() => controllerRef.current?.highlight("map", true)} onBlur={() => controllerRef.current?.highlight("map", false)} onClick={() => controllerRef.current?.activate("map")}>Ver el mapa</button>}
    {textureError && <p className="visually-hidden" role="alert">No se pudieron cargar las ilustraciones del libro.</p>}
  </div>;
}
