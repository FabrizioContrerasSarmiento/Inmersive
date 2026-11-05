"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { quizMovies } from "@/data/quizMovies";

const MODEL_PARTS = Object.freeze([
  { url: "/quiz/fountain_of_benzaiten_and_world_women_statues.glb.part-01", bytes: 67108864 },
  { url: "/quiz/fountain_of_benzaiten_and_world_women_statues.glb.part-02", bytes: 53525880 },
]);
const MODEL_SIZE = MODEL_PARTS.reduce((total, part) => total + part.bytes, 0);
const POSTER_POSITIONS = [
  [-8.2, 4.1, 4.2],
  [-6.1, 6.2, -5.8],
  [0, 4.4, -9.1],
  [6.4, 6.1, -5.2],
  [8.3, 4.2, 3.8],
  [1.2, 7.1, 8.2],
];

const STATUS_LABELS = {
  "not-started": "SIN COMENZAR",
  "in-progress": "EN CURSO",
  completed: "COMPLETADO",
};

function statusColor(status) {
  if (status === "completed") return "#7fb46a";
  if (status === "in-progress") return "#d6b45f";
  return "#735f3c";
}

function createStatusTexture(movie, state) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  context.fillStyle = "#152019e8";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = statusColor(state.status);
  context.lineWidth = 8;
  context.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
  context.fillStyle = "#f1dfaf";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "bold 34px Georgia, serif";
  const score = state.status === "not-started" ? "" : ` · ${state.correct}/5`;
  context.fillText(`${STATUS_LABELS[state.status]}${score}`, canvas.width / 2, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

async function loadPosterTexture(movie) {
  if (typeof createImageBitmap !== "function") {
    return new THREE.TextureLoader().loadAsync(movie.poster);
  }
  const response = await fetch(movie.poster);
  if (!response.ok) throw new Error(`No se pudo cargar ${movie.poster}`);
  const bytes = await response.arrayBuffer();
  const mimeType = movie.id === "shrek" ? "image/webp" : "image/jpeg";
  const bitmap = await createImageBitmap(new Blob([bytes], { type: mimeType }), {
    imageOrientation: "flipY",
    premultiplyAlpha: "none",
  });
  const texture = new THREE.Texture(bitmap);
  texture.needsUpdate = true;
  return texture;
}

function disposeScene(scene) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  scene.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    const objectMaterials = object.material ? (Array.isArray(object.material) ? object.material : [object.material]) : [];
    objectMaterials.forEach((material) => {
      materials.add(material);
      Object.values(material).forEach((value) => { if (value?.isTexture) textures.add(value); });
    });
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  textures.forEach((texture) => {
    texture.dispose();
    texture.image?.close?.();
    if (texture.image instanceof HTMLCanvasElement) {
      texture.image.width = 1;
      texture.image.height = 1;
    }
  });
}

export default function UniverseWorld({ activeQuiz, onModelError, onSelectMovie, onWebGLUnavailable, posterStates }) {
  const mountRef = useRef(null);
  const selectMovieRef = useRef(onSelectMovie);
  const modelErrorRef = useRef(onModelError);
  const webglUnavailableRef = useRef(onWebGLUnavailable);
  const posterStatesRef = useRef(posterStates);
  const updateStatesRef = useRef(() => {});
  const setQuizActiveRef = useRef(() => {});
  const activeQuizRef = useRef(activeQuiz);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [posterError, setPosterError] = useState("");
  const [hoveredMovie, setHoveredMovie] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => { selectMovieRef.current = onSelectMovie; }, [onSelectMovie]);
  useEffect(() => { modelErrorRef.current = onModelError; }, [onModelError]);
  useEffect(() => { webglUnavailableRef.current = onWebGLUnavailable; }, [onWebGLUnavailable]);
  useEffect(() => { posterStatesRef.current = posterStates; updateStatesRef.current(posterStates); }, [posterStates]);
  useEffect(() => { activeQuizRef.current = activeQuiz; setQuizActiveRef.current(activeQuiz); }, [activeQuiz]);

  useEffect(() => {
    const mount = mountRef.current;
    let disposed = false;
    let renderer;
    queueMicrotask(() => {
      if (disposed) return;
      setLoadProgress(0);
      setLoadError("");
      setPosterError("");
      setHoveredMovie(null);
    });
    try {
      renderer = new THREE.WebGLRenderer({ antialias: window.devicePixelRatio <= 1.5, alpha: false, powerPreference: "high-performance" });
    } catch {
      queueMicrotask(() => { if (!disposed) webglUnavailableRef.current?.(); });
      return () => { disposed = true; };
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.touchAction = "none";
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0b1510");
    scene.fog = new THREE.Fog("#101d16", 20, 44);
    const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 70);
    camera.position.set(0, 9.2, 23);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 3.3, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    controls.minDistance = 7;
    controls.maxDistance = 28;
    controls.minPolarAngle = 0.32;
    controls.maxPolarAngle = 1.47;
    controls.update();

    scene.add(new THREE.HemisphereLight("#d8e2c4", "#273525", 2.4));
    const keyLight = new THREE.DirectionalLight("#ffd69a", 3.1);
    keyLight.position.set(8, 15, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight("#7fa58a", 1.7);
    rimLight.position.set(-12, 8, -8);
    scene.add(rimLight);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(18, 64),
      new THREE.MeshStandardMaterial({ color: "#263522", roughness: 1, metalness: 0 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    scene.add(ground);

    const runeGeometry = new THREE.RingGeometry(10.8, 11.05, 80);
    const runeMaterial = new THREE.MeshBasicMaterial({ color: "#8ba15a", transparent: true, opacity: 0.16, side: THREE.DoubleSide });
    const rune = new THREE.Mesh(runeGeometry, runeMaterial);
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.01;
    scene.add(rune);

    const posterGroups = [];
    const posterMeshes = [];
    let focusAnimation = null;
    let savedView = null;
    let quizIsActive = false;

    function applyPosterState(group, state) {
      const normalizedState = state || { status: "not-started", correct: 0 };
      const color = new THREE.Color(statusColor(normalizedState.status));
      group.userData.frameMaterial.color.copy(color);
      group.userData.frameMaterial.emissive.copy(color).multiplyScalar(0.36);
      const oldTexture = group.userData.statusMaterial.map;
      const texture = createStatusTexture(group.userData.movie, normalizedState);
      group.userData.statusMaterial.map = texture;
      group.userData.statusMaterial.needsUpdate = true;
      if (oldTexture) { oldTexture.dispose(); oldTexture.image?.close?.(); }
      group.userData.state = normalizedState;
    }

    updateStatesRef.current = (states) => {
      posterGroups.forEach((group) => applyPosterState(group, states[group.userData.movieId]));
    };

    function addPoster(movie, index, texture) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const height = 3.35;
      const width = height * movie.posterAspect;
      const group = new THREE.Group();
      group.position.set(...POSTER_POSITIONS[index]);
      group.userData.movieId = movie.id;
      group.userData.movie = movie;
      group.userData.phase = index * 1.31;
      group.userData.baseY = group.position.y;
      group.userData.hovered = false;
      group.userData.hoverScale = 1;

      const frameMaterial = new THREE.MeshStandardMaterial({ color: "#735f3c", emissive: "#2d2518", emissiveIntensity: 1.4, roughness: 0.48, metalness: 0.34 });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.28, height + 0.28, 0.18), frameMaterial);
      frame.position.z = -0.08;
      group.add(frame);
      const posterMaterial = new THREE.MeshBasicMaterial({ map: texture, side: THREE.FrontSide, toneMapped: false });
      const poster = new THREE.Mesh(new THREE.PlaneGeometry(width, height), posterMaterial);
      poster.position.z = 0.025;
      poster.userData.posterGroup = group;
      poster.userData.movieId = movie.id;
      group.add(poster);

      const statusMaterial = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.FrontSide, toneMapped: false });
      const status = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(width + 0.25, 2.75), 0.48), statusMaterial);
      status.position.set(0, -height / 2 - 0.43, 0.03);
      group.add(status);
      Object.assign(group.userData, { frameMaterial, statusMaterial });
      scene.add(group);
      posterGroups.push(group);
      posterMeshes.push(poster);
      applyPosterState(group, posterStatesRef.current[movie.id]);
    }

    Promise.allSettled(quizMovies.map(async (movie, index) => {
      const texture = await loadPosterTexture(movie);
      if (disposed) { texture.dispose(); texture.image?.close?.(); return; }
      addPoster(movie, index, texture);
    })).then((results) => {
      if (disposed) return;
      const rejected = results.filter((result) => result.status === "rejected").length;
      if (rejected) setPosterError(`No se pudieron cargar ${rejected} de los seis pósters.`);
    });

    const loader = new GLTFLoader();
    const modelController = new AbortController();

    function modelLoaded(gltf) {
      if (disposed) {
        disposeScene(gltf.scene);
        return;
      }
      const modelRoot = gltf.scene;
      const originalBounds = new THREE.Box3().setFromObject(modelRoot);
      const originalSize = originalBounds.getSize(new THREE.Vector3());
      const maximum = Math.max(originalSize.x, originalSize.y, originalSize.z);
      if (!Number.isFinite(maximum) || maximum <= 0) {
        setLoadError("El modelo no contiene una geometría visible válida.");
        modelErrorRef.current?.();
        return;
      }
      modelRoot.scale.setScalar(14 / maximum);
      modelRoot.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(modelRoot);
      const center = bounds.getCenter(new THREE.Vector3());
      modelRoot.position.x -= center.x;
      modelRoot.position.z -= center.z;
      modelRoot.position.y -= bounds.min.y;
      modelRoot.traverse((object) => {
        if (!object.isMesh) return;
        object.castShadow = false;
        object.receiveShadow = false;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          if (material.map) material.map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        });
      });
      scene.add(modelRoot);
      setLoadProgress(100);
    }

    function modelFailed(error) {
      if (disposed) return;
      if (error?.name === "AbortError") return;
      setLoadError("No se pudo cargar el mundo 3D con sus texturas.");
      modelErrorRef.current?.(error);
    }

    async function loadModel() {
      try {
        const modelBytes = new Uint8Array(MODEL_SIZE);
        let modelOffset = 0;
        for (const [partIndex, part] of MODEL_PARTS.entries()) {
          const response = await fetch(part.url, { signal: modelController.signal });
          if (!response.ok) throw new Error(`No se pudo descargar la parte ${partIndex + 1} del modelo (${response.status}).`);
          const reader = response.body?.getReader();
          let partOffset = 0;
          if (!reader) {
            const partBytes = new Uint8Array(await response.arrayBuffer());
            if (partBytes.length !== part.bytes) throw new Error(`La parte ${partIndex + 1} del modelo está incompleta.`);
            modelBytes.set(partBytes, modelOffset);
            partOffset = partBytes.length;
          } else {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (partOffset + value.length > part.bytes) throw new Error(`La parte ${partIndex + 1} excede el tamaño esperado.`);
              modelBytes.set(value, modelOffset + partOffset);
              partOffset += value.length;
              if (!disposed) setLoadProgress(Math.max(1, Math.min(99, Math.round((modelOffset + partOffset) / MODEL_SIZE * 100))));
            }
          }
          if (partOffset !== part.bytes) throw new Error(`La parte ${partIndex + 1} del modelo está incompleta.`);
          modelOffset += part.bytes;
        }
        const header = new DataView(modelBytes.buffer, 0, 12);
        if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 || header.getUint32(8, true) !== MODEL_SIZE) {
          throw new Error("El archivo reconstruido no es un GLB válido.");
        }
        modelLoaded(await loader.parseAsync(modelBytes.buffer, ""));
      } catch (error) {
        modelFailed(error);
      }
    }
    void loadModel();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;
    let press = null;
    let frame = null;
    let lastTime = 0;
    let elapsed = 0;

    function posterAt(event) {
      const bounds = canvas.getBoundingClientRect();
      pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(posterMeshes, false)[0];
      return hit?.object?.userData?.posterGroup || null;
    }

    function focusPoster(group) {
      if (!group || focusAnimation || quizIsActive) return;
      savedView = { position: camera.position.clone(), target: controls.target.clone() };
      const outward = group.position.clone().setY(0).normalize();
      if (outward.lengthSq() < 0.1) outward.set(0, 0, 1);
      const destination = group.position.clone().add(outward.multiplyScalar(5.1)).add(new THREE.Vector3(0, 0.25, 0));
      focusAnimation = {
        kind: "open",
        movieId: group.userData.movieId,
        elapsed: 0,
        duration: reducedMotion ? 0.01 : 0.62,
        fromPosition: camera.position.clone(),
        toPosition: destination,
        fromTarget: controls.target.clone(),
        toTarget: group.position.clone(),
      };
      controls.enabled = false;
    }

    function restoreView() {
      if (!savedView) { controls.enabled = true; return; }
      focusAnimation = {
        kind: "restore",
        elapsed: 0,
        duration: reducedMotion ? 0.01 : 0.52,
        fromPosition: camera.position.clone(),
        toPosition: savedView.position,
        fromTarget: controls.target.clone(),
        toTarget: savedView.target,
      };
    }

    setQuizActiveRef.current = (active) => {
      quizIsActive = active;
      if (active) controls.enabled = false;
      else if (savedView) restoreView();
      else controls.enabled = true;
    };
    setQuizActiveRef.current(activeQuizRef.current);

    function pointerMove(event) {
      if (quizIsActive) return;
      if (press) press.distance = Math.max(press.distance, Math.hypot(event.clientX - press.x, event.clientY - press.y));
      if (event.pointerType === "touch") return;
      const group = posterAt(event);
      posterGroups.forEach((posterGroup) => { posterGroup.userData.hovered = posterGroup === group; });
      canvas.style.cursor = group ? "pointer" : "grab";
      const movie = group?.userData.movie || null;
      const state = group?.userData.state;
      const status = state ? state.status === "completed" ? `Completado · ${state.correct}/5` : state.status === "in-progress" ? `En curso · ${state.answered}/5` : "Sin comenzar" : "";
      setHoveredMovie(movie ? { title: movie.title, status } : null);
    }

    function pointerDown(event) {
      if (quizIsActive || event.button !== 0) return;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0, movieId: posterAt(event)?.userData.movieId || null };
    }

    function pointerUp(event) {
      if (!press || press.id !== event.pointerId || quizIsActive) { press = null; return; }
      const group = posterAt(event);
      const isTap = press.distance < 8 && group?.userData.movieId === press.movieId;
      press = null;
      if (isTap) focusPoster(group);
    }

    function pointerCancel() { press = null; }

    function pointerLeave() {
      press = null;
      posterGroups.forEach((group) => { group.userData.hovered = false; });
      canvas.style.cursor = "grab";
      setHoveredMovie(null);
    }

    function resize() {
      const { width, height } = mount.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75, Math.sqrt(1500000 / (width * height))));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = camera.aspect < 0.78 ? 52 : 44;
      camera.updateProjectionMatrix();
    }

    function ease(value) { return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2; }

    function animate(time) {
      frame = requestAnimationFrame(animate);
      if (document.hidden || time - lastTime < 32) return;
      const delta = Math.min((time - lastTime) / 1000 || 0, 0.08);
      lastTime = time;
      elapsed += delta;
      controls.update();
      posterGroups.forEach((group) => {
        if (!reducedMotion) group.position.y = group.userData.baseY + Math.sin(elapsed * 0.82 + group.userData.phase) * 0.16;
        group.lookAt(camera.position.x, group.position.y, camera.position.z);
        const targetScale = group.userData.hovered ? 1.1 : 1;
        group.userData.hoverScale = THREE.MathUtils.damp(group.userData.hoverScale, targetScale, 9, delta);
        group.scale.setScalar(group.userData.hoverScale);
      });
      rune.rotation.z = reducedMotion ? 0 : elapsed * 0.025;
      if (focusAnimation) {
        focusAnimation.elapsed += delta;
        const amount = ease(Math.min(1, focusAnimation.elapsed / focusAnimation.duration));
        camera.position.lerpVectors(focusAnimation.fromPosition, focusAnimation.toPosition, amount);
        controls.target.lerpVectors(focusAnimation.fromTarget, focusAnimation.toTarget, amount);
        camera.lookAt(controls.target);
        if (amount >= 1) {
          const completed = focusAnimation;
          focusAnimation = null;
          if (completed.kind === "open") selectMovieRef.current?.(completed.movieId);
          else { savedView = null; controls.enabled = true; }
        }
      }
      renderer.render(scene, camera);
    }

    function motionChanged(event) { reducedMotion = event.matches; }
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    motionQuery.addEventListener("change", motionChanged);
    canvas.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("pointercancel", pointerCancel);
    canvas.addEventListener("pointerleave", pointerLeave);
    resize();
    frame = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      modelController.abort();
      if (frame !== null) cancelAnimationFrame(frame);
      observer.disconnect();
      motionQuery.removeEventListener("change", motionChanged);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointerup", pointerUp);
      canvas.removeEventListener("pointercancel", pointerCancel);
      canvas.removeEventListener("pointerleave", pointerLeave);
      controls.dispose();
      updateStatesRef.current = () => {};
      setQuizActiveRef.current = () => {};
      disposeScene(scene);
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [retry]);

  const retryWorld = () => {
    setLoadProgress(0);
    setLoadError("");
    setPosterError("");
    setRetry((value) => value + 1);
  };

  return <div className="universe-world">
    <div ref={mountRef} className="universe-canvas" role="img" aria-label="Fuente y estatuas en un mundo fantástico, rodeadas por seis pósters flotantes de las películas de Shrek." />
    {loadProgress < 100 && !loadError && <div className="universe-model-loader" role="status">
      <span style={{ "--load": `${loadProgress}%` }} />
      <strong>Cargando el mundo… {loadProgress}%</strong>
      <small>El modelo incluye sus texturas y puede tardar por su tamaño.</small>
    </div>}
    {loadError && <div className="universe-world-error" role="alert">
      <strong>{loadError}</strong>
      <p>No se reemplazó por un escenario genérico.</p>
      <button type="button" onClick={retryWorld}>REINTENTAR CARGA</button>
    </div>}
    {posterError && <p className="universe-poster-error" role="alert">{posterError} <button type="button" onClick={retryWorld}>Reintentar</button></p>}
    {hoveredMovie && !activeQuiz && <p className="universe-poster-tooltip" role="status"><strong>{hoveredMovie.title}</strong><span>{hoveredMovie.status}</span></p>}
  </div>;
}
