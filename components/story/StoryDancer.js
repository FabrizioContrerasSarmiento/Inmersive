"use client";
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { danceBones, disposeStoryModel, preloadStoryModel } from '@/lib/storyModel';

export default function StoryDancer({ page, paused, step, onStep, onReady }) {
  const mount = useRef(null), live = useRef({ paused, step, onStep, onReady });
  const [status, setStatus] = useState('loading');
  useEffect(() => { live.current = { paused, step, onStep, onReady }; }, [paused, step, onStep, onReady]);
  useEffect(() => {
    const host = mount.current;
    let disposed = false, renderer, frame, model, mixer, actions = [], joints = [], previous = 0, time = 0, lastStep = -1;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .01, 100);
    const holder = new THREE.Group(); scene.add(holder);
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { queueMicrotask(() => { if (!disposed) setStatus('error'); }); return () => { disposed = true; }; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.setClearColor(0, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
    const canvas = renderer.domElement; canvas.setAttribute('aria-label', page.character); canvas.setAttribute('role', 'img'); host.appendChild(canvas);
    scene.add(new THREE.HemisphereLight('#fff1d0', '#756348', 2.5));
    const key = new THREE.DirectionalLight('#fff0cf', 3); key.position.set(-3, 5, 5); scene.add(key);
    const fill = new THREE.DirectionalLight('#c7dcff', 1.5); fill.position.set(3, 2, -2); scene.add(fill);
    let size = new THREE.Vector3(1, 2, 1);
    function resize() {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight); renderer.setSize(w, h, false); camera.aspect = w / h;
      const distance = Math.max(size.y * .6, size.x / camera.aspect * .6) / Math.tan(THREE.MathUtils.degToRad(16));
      camera.position.set(0, size.y * .56, distance + size.z * (page.rig === "dragon" ? .15 : .3)); camera.lookAt(0, size.y * .5, 0); camera.updateProjectionMatrix();
    }
    const observer = new ResizeObserver(resize); observer.observe(host); resize();
    preloadStoryModel(page.model).then(buffer => new GLTFLoader().parseAsync(buffer, '/3d/')).then(gltf => {
      if (disposed) { disposeStoryModel(gltf.scene); return; }
      model = gltf.scene; holder.add(model); model.rotation.y = page.yaw;
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model); const center = bounds.getCenter(new THREE.Vector3()); size = bounds.getSize(new THREE.Vector3());
      model.position.sub(new THREE.Vector3(center.x, bounds.min.y, center.z));
      // Normalize the imported unit system without changing the original files.
      const factor = 2 / Math.max(size.y, .01); holder.scale.setScalar(factor); size.multiplyScalar(factor);
      if (page.rig === 'donkey') {
        mixer = new THREE.AnimationMixer(model);
        actions = ['m_Donkey_int_footTap1', 'm_Donkey_gift_mexican', 'm_Donkey_tickleLoop'].map(name => gltf.animations.find(c => c.name === name)).filter(Boolean).map(clip => mixer.clipAction(clip));
      }
      joints = (danceBones[page.rig] || []).map(([name, axis, amplitude]) => { const bone = model.getObjectByName(name); return bone ? { bone, axis, amplitude, base: bone.rotation.clone() } : null; }).filter(Boolean);
      canvas.dataset.joints = String(joints.length); canvas.dataset.clips = String(actions.length);
      setStatus('ready'); live.current.onReady?.(); resize();
    }).catch(() => { if (!disposed) setStatus('error'); });
    function draw(now) {
      frame = requestAnimationFrame(draw);
      const dt = previous ? Math.min(.05, (now - previous) / 1000) : 0; previous = now;
      if (document.hidden || !model) return;
      const active = !live.current.paused && !motion.matches;
      if (active) time += dt;
      if (actions.length && lastStep !== live.current.step) {
        const prior = actions[Math.max(0, lastStep) % actions.length], next = actions[live.current.step % actions.length];
        prior.fadeOut(.22); next.reset().setEffectiveTimeScale(1.15).setEffectiveWeight(1).fadeIn(.22).play(); lastStep = live.current.step;
      }
      if (active) {
        mixer?.update(dt);
        const beat = time * (live.current.step % 2 ? 6.8 : 4.4);
        joints.forEach(({ bone, axis, amplitude, base }, i) => { bone.rotation.copy(base); bone.rotation[axis] += Math.sin(beat + (i % 2) * .7) * amplitude; });
        // Every imported character shares this body-level dance. Some GLBs have
        // no skeleton, so the holder supplies the bounce, sway and side step;
        // rigged characters keep their bone or native clip animation on top.
        holder.position.x = Math.sin(beat * .5) * .055;
        holder.position.y = Math.abs(Math.sin(beat)) * .04;
        holder.rotation.z = Math.sin(beat * .5) * .055;
        holder.rotation.y = Math.sin(beat * .25) * .035;
      }
      renderer.render(scene, camera);
    }
    const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
    function tap(event) {
      if (!model) return;
      const r = canvas.getBoundingClientRect(); pointer.set((event.clientX-r.left)/r.width*2-1, -(event.clientY-r.top)/r.height*2+1); ray.setFromCamera(pointer,camera);
      if (ray.intersectObject(model,true).length) live.current.onStep();
    }
    canvas.addEventListener('pointerup',tap); frame=requestAnimationFrame(draw);
    return () => { disposed=true; cancelAnimationFrame(frame); observer.disconnect(); canvas.removeEventListener('pointerup',tap); mixer?.stopAllAction(); if(model){mixer?.uncacheRoot(model);disposeStoryModel(model);} renderer.dispose();renderer.forceContextLoss();canvas.remove(); };
  }, [page]);
  return <div ref={mount} className="story-dancer" data-step={step} data-status={status} style={{ left: `${page.placement.left}%`, top: `${page.placement.top}%`, width: `${page.placement.width}%`, height: `${page.placement.height}%` }}>{status === 'loading' && <span className="story-model-status">{page.character} se acerca…</span>}{status === 'error' && <span className="story-model-status">El personaje no pudo aparecer. Podés continuar.</span>}</div>;
}
