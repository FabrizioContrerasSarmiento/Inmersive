"use client";

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { seededRandom } from '@/lib/fireflyPuzzle';
import { grainTexture } from '@/lib/realmMaterials';

// The search controller owns exposure; this renderer only presents it.
export default function HaystackScene({ objects, exposure, stage, marks }) {
  const mount = useRef(null), live = useRef({ marks });
  const [fallback, setFallback] = useState(false);
  useEffect(() => { live.current = { marks }; }, [marks]);
  useEffect(() => {
    const host = mount.current;
    let renderer, disposed = false;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
    catch { queueMicrotask(() => { if (!disposed) setFallback(true); }); return () => { disposed = true; }; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor('#0d1c13'); renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
    const canvas = renderer.domElement; host.appendChild(canvas); canvas.setAttribute('aria-hidden', 'true');
    const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-4.8, 4.8, 3.6, -3.6, .1, 35);
    camera.position.set(0, 0, 12);
    scene.add(new THREE.HemisphereLight('#f5dba5', '#34462d', 2.4));
    const sun = new THREE.DirectionalLight('#ffe4a5', 3); sun.position.set(-4, 5, 7); scene.add(sun);
    const glow = new THREE.PointLight('#b8e996', 15, 10); glow.position.set(2, -2, 4); scene.add(glow);
    const make = (geometry, material, parent = scene, xyz = [0, 0, 0]) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...xyz); parent.add(mesh); return mesh; };
    const mat = (color, rest = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...rest });
    const wood = grainTexture('wood');
    make(new THREE.PlaneGeometry(11, 9), mat('#453d24', { map: wood }), scene, [0, 0, -.3]);
    for (const x of [-4.7, 4.7]) make(new THREE.BoxGeometry(.15, 7.2, .3), mat('#584225'), scene, [x, 0, 0]);
    let straw, stems = [], treasures = [], sack, onion;
    const random = seededRandom(341);
    const silver = mat('#d8e0d8', { metalness: .8, roughness: .24, emissive: '#bde4b5', emissiveIntensity: .12 });
    const rusty = mat('#887051', { metalness: .4 });
    if (stage === 0) {
      const pile = make(new THREE.SphereGeometry(1, 40, 20), mat('#76602b')); pile.scale.set(4.7, 3.4, .28); pile.position.z = -.04;
      objects.forEach(({ index, kind, tilt }) => {
        const group = new THREE.Group(); group.position.set(-3.6 + index % 4 * 2.4, 2.4 - Math.floor(index / 4) * 2.4, .34); group.rotation.z = tilt; scene.add(group);
        if (kind === 'needle') {
          make(new THREE.CylinderGeometry(.022, .022, .9, 8), silver, group);
          make(new THREE.ConeGeometry(.023, .18, 8), silver, group, [0, -.54, 0]).rotation.z = Math.PI;
          const eye = make(new THREE.TorusGeometry(.09, .021, 6, 20), silver, group, [0, .55, 0]); eye.scale.y = 1.7;
        } else if (kind === 'nail' || kind === 'pin') {
          make(new THREE.CylinderGeometry(.03, .035, 1, 8), kind === 'pin' ? silver : rusty, group);
          const head = make(kind === 'pin' ? new THREE.SphereGeometry(.12, 10, 8) : new THREE.CylinderGeometry(.15, .15, .05, 12), rusty, group, [0, .5, 0]); head.rotation.x = Math.PI / 2;
        } else if (kind === 'bone') {
          const bone = mat('#bdba92'); make(new THREE.CylinderGeometry(.08, .07, .7, 8), bone, group);
          for (const y of [-.38, .38]) for (const x of [-.07, .07]) make(new THREE.SphereGeometry(.11, 10, 8), bone, group, [x, y, 0]);
        } else { const thorn = make(new THREE.ConeGeometry(.14, 1.1, 7), mat('#5d3824'), group); thorn.rotation.z = -.3; }
        treasures.push(group);
      });
      const strawMat = mat('#c0a055');
      straw = new THREE.InstancedMesh(new THREE.CylinderGeometry(.015, .025, 1, 4), strawMat, 1152); scene.add(straw);
      for (let i = 0; i < 1152; i++) {
        const zone = Math.floor(i / 96), angle = random() * Math.PI * 2, radius = Math.sqrt(random());
        stems.push({ zone, x: -3.6 + zone % 4 * 2.4 + Math.cos(angle) * radius * 1.28, y: 2.4 - Math.floor(zone / 4) * 2.4 + Math.sin(angle) * radius * 1.22, z: .6 + random() * .48, angle: random() * Math.PI, scale: .4 + random() * 1.2, dx: Math.cos(angle), dy: Math.sin(angle) });
        straw.setColorAt(i, new THREE.Color().setHSL(.11 + random() * .025, .4 + random() * .2, .27 + random() * .28));
      }
    } else {
      const clothCanvas = document.createElement('canvas'); clothCanvas.width = clothCanvas.height = 64;
      const ctx = clothCanvas.getContext('2d'); ctx.fillStyle = '#a68b59'; ctx.fillRect(0, 0, 64, 64);
      for (let n = 0; n < 64; n += 4) { ctx.fillStyle = '#5e4e32'; ctx.fillRect(n, 0, 1, 64); ctx.fillStyle = '#d3bb87'; ctx.fillRect(0, n, 64, 1); }
      const cloth = new THREE.CanvasTexture(clothCanvas); cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(8, 8); cloth.colorSpace = THREE.SRGBColorSpace;
      const bagGeometry = new THREE.SphereGeometry(1, 40, 28);
      const vertices = bagGeometry.attributes.position;
      for (let i = 0; i < vertices.count; i++) vertices.setX(i, vertices.getX(i) * (1 - Math.max(0, vertices.getY(i)) * .6));
      bagGeometry.computeVertexNormals();
      sack = make(bagGeometry, mat('#b49362', { map: cloth, bumpMap: cloth, bumpScale: .025 })); sack.scale.set(2.9, 2.85, .65);
      const mouth = make(new THREE.TorusGeometry(1, .18, 8, 40), mat('#816337'), scene, [0, 2.4, .45]); mouth.scale.set(.8, .16, 1);
      for (let i = 0; i < 16; i++) { const fold = make(new THREE.CylinderGeometry(.018, .035, .55, 5), mat('#8a7047'), scene, [(i - 7.5) * .12, 2.35, .28]); fold.rotation.z = (i - 7.5) * -.035; }
      const profile = [[0, -.7], [.45, -.65], [.68, -.2], [.55, .45], [.18, .75], [.08, .95]].map(([x, y]) => new THREE.Vector2(x, y));
      onion = make(new THREE.LatheGeometry(profile, 40), mat('#d4ab66', { map: grainTexture('skin'), emissive: '#997035', emissiveIntensity: .25 }), scene, [0, 1.4, .85]); onion.scale.setScalar(.65);
    }
    const dummy = new THREE.Object3D(), motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = null, last = 0;
    function draw(now) {
      frame = null; if (disposed || document.hidden) return;
      if (now - last < 32) { frame = requestAnimationFrame(draw); return; } last = now;
      if (straw) {
        stems.forEach((stem, i) => { const clear = exposure.current[stem.zone] || 0;
          dummy.position.set(stem.x + stem.dx * clear * .94, stem.y + stem.dy * clear * .94, stem.z - clear * .35);
          dummy.rotation.set(.12 * Math.sin(stem.angle), .12, stem.angle + clear * stem.dx * .7); dummy.scale.set(1, stem.scale, 1); dummy.updateMatrix(); straw.setMatrixAt(i, dummy.matrix);
        }); straw.instanceMatrix.needsUpdate = true;
        treasures.forEach((object, i) => { object.visible = exposure.current[i] > .35; });
        silver.emissiveIntensity = motion.matches ? .3 : .15 + Math.max(0, Math.sin(now / 650)) ** 14 * .9;
      }
      if (sack) { sack.scale.y = 2.85 - (stage === 2 ? live.current.marks * .14 : 0); onion.visible = stage === 2 && live.current.marks >= 2; onion.position.y = 1.4 + live.current.marks * .12; }
      renderer.render(scene, camera); frame = requestAnimationFrame(draw);
    }
    function resize() { renderer.setSize(host.clientWidth, host.clientHeight, false); }
    function visibility() { if (document.hidden) { cancelAnimationFrame(frame); frame = null; } else if (frame === null) frame = requestAnimationFrame(draw); }
    const observer = new ResizeObserver(resize); observer.observe(host); document.addEventListener('visibilitychange', visibility); resize(); frame = requestAnimationFrame(draw);
    return () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); document.removeEventListener('visibilitychange', visibility);
      const geometries = new Set(), materials = new Set(), textures = new Set();
      scene.traverse(obj => { if (obj.geometry) geometries.add(obj.geometry); if (obj.material) materials.add(obj.material); });
      materials.forEach(m => { Object.values(m).forEach(v => { if (v?.isTexture) textures.add(v); }); m.dispose(); }); geometries.forEach(g => g.dispose()); textures.forEach(t => t.dispose());
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    };
  }, [objects, exposure, stage]);
  return <div ref={mount} className="hay-scene" data-fallback={fallback}>{fallback && <span className="hay-fallback-label">{stage === 0 ? 'Paja dorada bajo las raíces' : 'El saco encantado'}</span>}</div>;
}
