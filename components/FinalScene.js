"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useNarrative } from "@/components/NarrativeRuntime";

const VICTORY = "¡Lo lograste! Recuperaste todas las páginas perdidas.";

function woodTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#745137"; ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 190; i += 1) {
    const x = (i * 97) % 256;
    ctx.strokeStyle = i % 4 ? "#3c291b35" : "#c69a6540";
    ctx.lineWidth = 1 + i % 3;
    ctx.beginPath(); ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (i % 11) - 5, 170, x - (i % 13) + 6, 340, x + (i % 17) - 8, 512);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function signTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = 280;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 280);
  gradient.addColorStop(0, "#856042"); gradient.addColorStop(0.52, "#65432e"); gradient.addColorStop(1, "#38291f");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1024, 280);
  for (let i = 0; i < 90; i += 1) {
    ctx.strokeStyle = i % 3 ? "#d4a46e13" : "#1b120e25";
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, (i * 71) % 280);
    ctx.bezierCurveTo(270, (i * 71) % 280 + 10, 740, (i * 71) % 280 - 9, 1024, (i * 71) % 280 + 4); ctx.stroke();
  }
  ctx.strokeStyle = "#cda66d"; ctx.lineWidth = 5; ctx.strokeRect(14, 14, 996, 252);
  ctx.strokeStyle = "#49311e"; ctx.lineWidth = 3; ctx.strokeRect(25, 25, 974, 230);
  ctx.fillStyle = "#f2d99f"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "#120b06"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.font = "bold 82px Georgia, serif"; ctx.fillText("¡Lo lograste!", 512, 103);
  ctx.font = "43px Georgia, serif"; ctx.fillText("Recuperaste todas las páginas perdidas.", 512, 198);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function fireflyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64; canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const glow = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  glow.addColorStop(0, "#fff3bd"); glow.addColorStop(0.18, "#ffe48cdd"); glow.addColorStop(1, "#f1c35b00");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export default function FinalScene({ onRestart, resetting, resetError }) {
  const mountRef = useRef(null);
  const [unavailable, setUnavailable] = useState(false);
  const [opened, setOpened] = useState(false);
  const openDoor = useRef(() => {});
  const { playSound } = useNarrative();

  useEffect(() => {
    const mount = mountRef.current;
    let disposed = false;
    openDoor.current = () => setOpened(true);
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" }); }
    catch { queueMicrotask(() => { if (!disposed) setUnavailable(true); }); return () => { disposed = true; openDoor.current = () => {}; }; }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.55;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#121c19");
    scene.fog = new THREE.FogExp2("#192720", 0.075);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
    const textures = [woodTexture(), signTexture(), fireflyTexture()];
    const timber = new THREE.MeshStandardMaterial({ map: textures[0], color: "#b48a58", roughness: 1 });
    const darkTimber = new THREE.MeshStandardMaterial({ map: textures[0], color: "#765337", roughness: 1 });
    const roofMat = new THREE.MeshStandardMaterial({ color: "#302b23", roughness: 1, side: THREE.DoubleSide });
    const earth = new THREE.MeshStandardMaterial({ color: "#354632", roughness: 1 });
    const water = new THREE.MeshStandardMaterial({ color: "#283e39", roughness: 0.28, metalness: 0.12, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
    const reedMat = new THREE.MeshStandardMaterial({ color: "#536348", roughness: 1 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: "#24291f", roughness: 1 });
    const warm = new THREE.MeshBasicMaterial({ map: textures[2], color: "#f8b65b", transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const signMat = new THREE.MeshBasicMaterial({ map: textures[1] });
    const fireflyMat = new THREE.PointsMaterial({ map: textures[2], color: "#ffe38d", size: 0.16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });

    function block(parent, w, h, d, material, x, y, z, rotation = 0) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z); mesh.rotation.z = rotation; parent.add(mesh); return mesh;
    }
    const ground = new THREE.Mesh(new THREE.CircleGeometry(24, 48), earth);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.12; scene.add(ground);
    for (const [x, z, scale] of [[-3.1, 1.8, 1.5], [2.8, 1.9, 1.25], [-2.2, -0.6, 1], [2.4, -1, 1.25]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(scale, 30), water);
      pool.rotation.x = -Math.PI / 2; pool.scale.y = 0.55; pool.position.set(x, -0.105, z); scene.add(pool);
    }

    const house = new THREE.Group(); scene.add(house);
    block(house, 2.8, 0.19, 2.7, darkTimber, 0, 0.08, 0);
    for (let i = 0; i < 9; i += 1) {
      const x = -1.24 + i * 0.31;
      const skew = Math.sin(i * 4.3) * 0.045;
      block(house, 0.305, 2.95 + (i % 3) * 0.07, 0.14, i % 3 === 0 ? darkTimber : timber, x, 1.6, -1.18, skew);
    }
    for (const x of [-1.3, 1.3]) {
      for (let i = 0; i < 8; i += 1) block(house, 0.14, 2.9, 0.31, i % 3 === 0 ? darkTimber : timber, x, 1.6, -1.04 + i * 0.3, Math.sin(i * 5) * 0.025);
      block(house, 0.48, 2.85, 0.18, timber, x, 1.58, 1.18, x * 0.035);
    }
    block(house, 2.8, 0.42, 0.18, timber, 0, 2.8, 1.18);
    for (const x of [-1.13, 1.13]) block(house, 0.17, 3.02, 0.2, darkTimber, x, 1.58, 1.29, x * 0.02);
    const leftRoof = block(house, 1.8, 0.15, 3.15, roofMat, -0.76, 3.28, 0, 0.48);
    const rightRoof = block(house, 1.8, 0.15, 3.15, roofMat, 0.76, 3.28, 0, -0.48);
    leftRoof.rotation.y = 0.025; rightRoof.rotation.y = -0.02;
    for (const x of [-1.27, 1.27]) block(house, 0.13, 2.65, 0.12, darkTimber, x, 1.58, 1.31, x * 0.025);

    // The opening is an actual hole in the door geometry, with a lit interior behind it.
    const shape = new THREE.Shape();
    shape.moveTo(-0.76, 0); shape.lineTo(0.76, 0); shape.lineTo(0.76, 2.47); shape.lineTo(-0.76, 2.47); shape.closePath();
    const moon = new THREE.Path();
    moon.moveTo(0.11, 1.37);
    moon.bezierCurveTo(-0.38, 1.42, -0.43, 2.13, 0.04, 2.2);
    moon.bezierCurveTo(-0.08, 2.0, -0.05, 1.65, 0.11, 1.37);
    moon.closePath(); shape.holes.push(moon);
    const doorPivot = new THREE.Group(); doorPivot.position.set(-0.76, 0.18, 1.33); house.add(doorPivot);
    const door = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.075, bevelEnabled: false, curveSegments: 16 }), darkTimber);
    door.position.x = 0.76; doorPivot.add(door);
    for (const x of [0.28, 0.52, 1.01, 1.27]) block(doorPivot, 0.025, 2.42, 0.015, trunkMat, x, 1.24, 1.43 - 1.33);
    for (const y of [0.43, 0.73, 1.04]) block(doorPivot, 0.18, 0.035, 0.025, timber, 1.28, y, 0.12);
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: "#d6ad6b", metalness: 0.65, roughness: 0.36 }));
    handle.position.set(1.27, 1.07, 0.14); doorPivot.add(handle);
    const innerLight = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.7), warm);
    innerLight.position.set(0, 1.43, 1.08); house.add(innerLight);
    const doorLight = new THREE.PointLight("#ffb862", 0, 6, 2);
    doorLight.position.set(0.1, 1.55, 1.55); house.add(doorLight);
    const doorstep = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 2.7), new THREE.MeshBasicMaterial({ map: textures[2], color: "#b57237", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    doorstep.rotation.x = -Math.PI / 2; doorstep.position.set(0.15, -0.092, 2.0); scene.add(doorstep);

    const sign = new THREE.Group(); sign.position.set(0, 3.95, 1.54); sign.visible = false; scene.add(sign);
    block(sign, 2.9, 0.79, 0.1, signMat, 0, 0, 0);
    for (const x of [-1.38, 1.38]) block(sign, 0.065, 0.82, 0.13, darkTimber, x, 0, 0.03);
    for (const x of [-0.95, 0.95]) block(sign, 0.035, 0.47, 0.035, darkTimber, x, -0.59, -0.09);

    const trees = [ [-4.2,-2.7,4.5], [4.1,-2.9,4.8], [-5.5,0.6,3.8], [5.2,0.7,4], [-2.9,-4.3,4.6], [2.8,-4.6,4.9] ];
    for (const [x,z,h] of trees) {
      const root = new THREE.Group(); root.position.set(x, 0, z); scene.add(root);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.28, h, 6), trunkMat);
      trunk.position.y = h / 2; trunk.rotation.z = x < 0 ? -0.13 : 0.16; root.add(trunk);
      for (const side of [-1,1]) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.11, 2.1, 5), trunkMat);
        branch.position.set(side * 0.56, h * 0.74, 0); branch.rotation.z = side * 0.76; root.add(branch);
      }
    }
    const reedGeometry = new THREE.CylinderGeometry(0.014, 0.05, 1, 4);
    const reeds = new THREE.InstancedMesh(reedGeometry, reedMat, 100);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 100; i += 1) {
      const angle = i * 2.39996, radius = 2.35 + Math.sqrt(i / 100) * 4.2;
      dummy.position.set(Math.cos(angle) * radius, 0.18 + (i % 7) * 0.038, Math.sin(angle) * radius);
      dummy.rotation.set(0, angle, Math.sin(i * 8) * 0.2);
      dummy.scale.set(1, 0.55 + (i % 9) * 0.07, 1); dummy.updateMatrix(); reeds.setMatrixAt(i, dummy.matrix);
    }
    reeds.instanceMatrix.needsUpdate = true; scene.add(reeds);
    const fireflyPositions = new Float32Array(46 * 3);
    for (let i = 0; i < 46; i += 1) {
      const angle = i * 2.4, radius = 1.5 + (i % 11) * 0.36;
      fireflyPositions[i*3] = Math.cos(angle) * radius;
      fireflyPositions[i*3+1] = 0.6 + ((i * 13) % 31) / 16;
      fireflyPositions[i*3+2] = Math.sin(angle) * radius + 1.1;
    }
    const fireflyGeometry = new THREE.BufferGeometry(); fireflyGeometry.setAttribute("position", new THREE.BufferAttribute(fireflyPositions, 3));
    const fireflies = new THREE.Points(fireflyGeometry, fireflyMat); scene.add(fireflies);

    scene.add(new THREE.HemisphereLight("#bec9ae", "#354232", 2.15));
    const dusk = new THREE.DirectionalLight("#eab47c", 2.15); dusk.position.set(-3, 6, 5); scene.add(dusk);
    dusk.castShadow = true; dusk.shadow.mapSize.setScalar(window.innerWidth < 700 ? 512 : 1024);
    Object.assign(dusk.shadow.camera, { left: -6, right: 6, top: 7, bottom: -4, near: .5, far: 25 });
    dusk.shadow.bias = -.001; dusk.shadow.normalBias = .03;
    scene.traverse(object => { if (object.isMesh) { object.receiveShadow = true; object.castShadow = [timber, darkTimber, roofMat].includes(object.material); } });
    const moonlight = new THREE.DirectionalLight("#738f9b", 0.85); moonlight.position.set(5, 4, -4); scene.add(moonlight);
    const fill = new THREE.PointLight("#e6a26c", 13, 13, 2); fill.position.set(2, 3.1, 5); scene.add(fill);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = motionQuery.matches, frame = null, lastTime = null, elapsed = 0;
    let opening = 0, doorRequested = false, entranceSound = false, press = null;
    const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
    openDoor.current = () => {
      if (doorRequested) return;
      doorRequested = true; setOpened(true); playSound("door"); schedule();
    };
    function hitsDoor(event) {
      const bounds = canvas.getBoundingClientRect();
      pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObject(doorPivot, true).length > 0;
    }
    function pointerMove(event) { canvas.style.cursor = hitsDoor(event) && !doorRequested ? "pointer" : "default"; }
    function pointerDown(event) { if (event.button === 0) press = { id: event.pointerId, x: event.clientX, y: event.clientY, hit: hitsDoor(event) }; }
    function pointerUp(event) {
      if (press?.id === event.pointerId && press.hit && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 12 && hitsDoor(event)) openDoor.current();
      press = null;
    }
    function cancelPointer() { press = null; }
    function schedule() { if (!disposed && frame === null && !document.hidden) frame = requestAnimationFrame(animate); }
    function resize() {
      const { width, height } = mount.getBoundingClientRect(); if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(1600000 / (width * height))));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const portrait = camera.aspect < 0.8;
      sign.scale.x = portrait ? 0.89 : 1;
      camera.position.set(portrait ? 0.6 : 4.1, portrait ? 3.25 : 3.1, portrait ? 10.8 : 8.3);
      camera.lookAt(0, 1.75, 0); camera.updateProjectionMatrix(); schedule();
    }
    function animate(time) {
      frame = null;
      const dt = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time; elapsed += dt;
      const celebration = reduced ? 1 : THREE.MathUtils.smoothstep(elapsed, 0.15, 2.0);
      if (celebration > .2 && !entranceSound) { entranceSound = true; playSound("magic"); }
      opening = reduced ? Number(doorRequested) : THREE.MathUtils.damp(opening, Number(doorRequested), 3, dt);
      doorLight.intensity = 6.5 * celebration;
      warm.opacity = 0.6 * celebration;
      doorstep.material.opacity = 0.3 * celebration;
      fireflyMat.opacity = 0.85 * celebration;
      doorPivot.rotation.y = (reduced ? 0.09 : 0.09 + Math.sin(elapsed * 0.75) * 0.017) * celebration - opening * .68;
      sign.visible = opening > .05;
      sign.scale.y = Math.max(.02, opening);
      fireflies.position.y = reduced ? 0 : Math.sin(elapsed * 0.65) * 0.06;
      if (!reduced) {
        camera.position.x = (camera.aspect < 0.8 ? 0.6 : 4.1) + Math.sin(elapsed * 0.13) * 0.075;
        camera.position.z = (camera.aspect < .8 ? 10.8 : 8.3) + (1 - celebration) * 2;
        camera.lookAt(0, 1.75, 0);
      }
      renderer.render(scene, camera);
      if (!reduced || celebration < 1) schedule();
    }
    function motionChanged(event) { reduced = event.matches; lastTime = null; schedule(); }
    function visibilityChanged() { lastTime = null; if (document.hidden) { if (frame !== null) cancelAnimationFrame(frame); frame = null; } else schedule(); }
    const observer = new ResizeObserver(resize); observer.observe(mount);
    window.addEventListener("resize", resize); document.addEventListener("visibilitychange", visibilityChanged); motionQuery.addEventListener("change", motionChanged);
    canvas.addEventListener("pointermove", pointerMove); canvas.addEventListener("pointerdown", pointerDown); canvas.addEventListener("pointerup", pointerUp); canvas.addEventListener("pointercancel", cancelPointer);
    resize();
    return () => {
      disposed = true; if (frame !== null) cancelAnimationFrame(frame); observer.disconnect();
      openDoor.current = () => {};
      canvas.removeEventListener("pointermove", pointerMove); canvas.removeEventListener("pointerdown", pointerDown); canvas.removeEventListener("pointerup", pointerUp); canvas.removeEventListener("pointercancel", cancelPointer);
      window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", visibilityChanged); motionQuery.removeEventListener("change", motionChanged);
      const geometries = new Set(), materials = new Set();
      scene.traverse((object) => { if (object.geometry) geometries.add(object.geometry); if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => materials.add(material)); });
      geometries.forEach((geometry) => geometry.dispose()); materials.forEach((material) => material.dispose());
      dusk.shadow.map?.dispose();
      textures.forEach((texture) => { texture.dispose(); if (texture.image) { texture.image.width = 1; texture.image.height = 1; } });
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    };
  }, [playSound]);

  return <section className="final-scene" aria-label="Final del cuento">
    <div className="final-stage" ref={mountRef} role="img" aria-label="Retrete de madera en un pantano al anochecer, con una luna recortada en la puerta y un cartel que anuncia la victoria." />
    {unavailable && <p className="final-fallback" role="status">{opened ? VICTORY : "La casita del pantano guarda el final. Tocá su puerta."}</p>}
    {opened && <p className="visually-hidden" role="status">{VICTORY}</p>}
    <button className="final-open ink-action" type="button" onClick={() => openDoor.current()} disabled={opened}>{opened ? "El cuento está a salvo" : "Tocar la puerta"}</button>
    <button className="final-return" type="button" onClick={onRestart} disabled={resetting}>VOLVER A LAS PÁGINAS →</button>
    {resetError && <p className="final-reset-error" role="alert">{resetError}</p>}
  </section>;
}
