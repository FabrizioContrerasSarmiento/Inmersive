import * as THREE from "three";
import { grainTexture } from "./realmMaterials.js";

const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .84, ...extra });
function mesh(parent, geometry, mat, position = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, mat); object.position.set(...position); parent.add(object); return object;
}
function tube(parent, points, radius, mat) {
  return mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 24, radius, 6, false), mat);
}

// Low-cost, procedural fog. Three translucent sheets supply depth without a
// second renderer, postprocessing pass, or downloaded textures.
export function addRealmAtmosphere(world, realm, portal = false) {
  const root = new THREE.Group(); world.root.add(root);
  const fog = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, glow: { value: 0 }, tint: { value: new THREE.Color(realm === "pantano" ? "#a3b77b" : realm === "duloc" ? "#bfa572" : "#8f91ab") } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform float time;uniform float glow;uniform vec3 tint;
      void main(){vec2 q=vUv;float bands=sin(q.x*23.+sin(q.y*13.+time*.09)*2.+time*.06)*.5+.5;
      float veil=pow(max(0.,sin(q.x*3.14159)*sin(q.y*3.14159)),2.);
      gl_FragColor=vec4(tint*(.5+glow*.3),veil*(.07+bands*.09));}`,
  });
  for (let i = 0; i < 3; i++) {
    const sheet = mesh(root, new THREE.PlaneGeometry(13, 2.1), fog, [0, -.1 + i * .45, -1.3 - i * 1.7]); sheet.rotation.x = -.23;
  }
  const glimmer = new THREE.PointLight(realm === "castillo" ? "#d8e7ff" : "#edca79", 0, 5);
  glimmer.position.set(-2, .5, 1); root.add(glimmer);
  const details = [];
  const gears = [], gates = [];
  const glowMat = material(realm === "pantano" ? "#c0aa79" : "#aa8246", { emissive: "#edc575", emissiveIntensity: .05, metalness: realm === "pantano" ? 0 : .55 });
  const dark = material(realm === "pantano" ? "#34462a" : "#3b3337");
  const addDetail = (id, label, phrase, sound, position) => {
    const group = new THREE.Group(); group.position.set(...position); root.add(group); group.userData.action = `detail:${id}`;
    const entry = { id, label, phrase, sound, group, pulse: 0 }; details.push(entry); world.interactive.push(group); return group;
  };
  if (realm === "pantano") {
    const fungi = addDetail("hongos", "Tocar los hongos", "La luz duerme debajo de sus sombreros.", "water", [-2.15, -.42, 1.1]);
    for (let i = 0; i < 5; i++) {
      const x = Math.sin(i * 2.4) * .34, z = Math.cos(i * 2.4) * .3, height = .25 + i * .045;
      mesh(fungi, new THREE.CylinderGeometry(.045, .07, height, 7), glowMat, [x, height / 2, z]);
      mesh(fungi, new THREE.SphereGeometry(.19, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), glowMat, [x, height, z]);
    }
    const reeds = new THREE.InstancedMesh(new THREE.ConeGeometry(.075, .9, 4), dark, 90); root.add(reeds);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 90; i++) {
      dummy.position.set((i % 2 ? -1 : 1) * (2.7 + (i % 7) * .2), -.1, -3.8 + (i % 21) * .32);
      dummy.rotation.set(Math.sin(i) * .15, i, Math.cos(i) * .2); dummy.scale.setScalar(.65 + (i % 5) * .13); dummy.updateMatrix(); reeds.setMatrixAt(i, dummy.matrix);
    }
    const stone = addDetail("huellas", "Examinar las huellas", "Dos huellas enormes. Alguien pasó por aquí sin hacer ruido.", "water", [2.3, -.42, 1.15]);
    for (const x of [-.15, .15]) { const foot = mesh(stone, new THREE.SphereGeometry(.23, 12, 8), dark, [x, 0, x]); foot.scale.set(.65, .13, 1.6); }
  } else if (realm === "duloc") {
    for (const side of [-1, 1]) {
      const gate = mesh(root, new THREE.BoxGeometry(1.1, 3.7, .18), dark, [side * .57, 1.6, -1.8]); gates.push({ gate, side });
      for (let i = 0; i < 5; i++) mesh(gate, new THREE.BoxGeometry(.035, 3.5, .05), glowMat, [-.4 + i * .2, 0, .13]);
      const gear = new THREE.Group(); gear.position.set(side * 2.25, 1.8, -.7); root.add(gear); gears.push({ gear, side });
      mesh(gear, new THREE.TorusGeometry(.35, .07, 8, 28), glowMat);
      for (let i = 0; i < 10; i++) { const tooth = mesh(gear, new THREE.BoxGeometry(.12, .15, .1), glowMat, [Math.sin(i * Math.PI / 5) * .4, Math.cos(i * Math.PI / 5) * .4, 0]); tooth.rotation.z = -i * Math.PI / 5; }
    }
    const mechanism = addDetail("campana", "Tocar la campana", "Hasta las campanas de Duloc conocen su turno.", "mechanism", [-2.2, .55, 1]);
    mesh(mechanism, new THREE.CylinderGeometry(.12, .3, .42, 20, 1, true), glowMat, [0, .3, 0]);
    mesh(mechanism, new THREE.TorusGeometry(.31, .035, 8, 24), glowMat, [0, .08, 0]).rotation.x = Math.PI / 2;
    const seal = addDetail("rosa", "Examinar la rosa de piedra", "Una flor tallada: aquí hasta el jardín obedece al cincel.", "mechanism", [2.3, .2, .8]);
    for (let i = 0; i < 6; i++) { const petal = mesh(seal, new THREE.SphereGeometry(.16, 10, 8), glowMat, [Math.cos(i) * .19, Math.sin(i) * .19, 0]); petal.scale.z = .3; }
    for (const x of [-3.4, 3.4]) {
      const arch = new THREE.Group(); arch.position.x = x; root.add(arch);
      mesh(arch, new THREE.BoxGeometry(.35, 4.2, .5), dark, [0, 1.5, -1]);
      for (let i = 0; i < 4; i++) mesh(arch, new THREE.BoxGeometry(.55, .1, .65), glowMat, [0, i - .3, -1]);
    }
  } else {
    const echo = addDetail("eco", "Tocar el eco de cristal", "El cristal devuelve una voz que el fuego no pudo borrar.", "mirrorStep", [-2.15, .2, 1.1]);
    for (let i = 0; i < 4; i++) { const shard = mesh(echo, new THREE.ConeGeometry(.14, .65, 4), glowMat, [Math.sin(i) * .25, .14, Math.cos(i) * .2]); shard.rotation.z = (i - 1.5) * .25; }
    const chain = addDetail("cadena", "Rozar la cadena", "La piedra guarda el calor de una antigua llama.", "mechanism", [2.25, .3, 1]);
    for (let i = 0; i < 6; i++) { const link = mesh(chain, new THREE.TorusGeometry(.1, .025, 6, 12), dark, [0, i * .14, 0]); link.rotation.y = i % 2 * Math.PI / 2; }
  }
  const rings = Array.from({ length: 3 }, (_, index) => {
    const ring = mesh(root, new THREE.RingGeometry(.44, .46, 48), new THREE.MeshBasicMaterial({ color: "#d9d48a", side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false }), [-1.6, -.55 + index * .003, 1]); ring.rotation.x = -Math.PI / 2; return ring;
  });
  world.details = details;
  world.activateDetail = id => { const detail = details.find(d => d.id === id); if (detail) detail.pulse = 1; return detail; };
  let lastKey = "", pulse = 0;
  const tick = world.tick;
  world.tick = (time, delta, state, reduced, hovered, pointer) => {
    const key = `${state.stage}:${state.marks}:${state.failures}:${state.status}`;
    if (key !== lastKey) { if (lastKey && state.feedback) pulse = 1; lastKey = key; }
    pulse = Math.max(0, pulse - delta * .45);
    tick(time, delta, state, reduced, hovered, pointer);
    fog.uniforms.time.value = reduced ? 0 : time; fog.uniforms.glow.value = pulse;
    let detailGlow = 0;
    details.forEach(detail => {
      detail.pulse = Math.max(0, detail.pulse - delta * .5); detailGlow = Math.max(detailGlow, detail.pulse);
      detail.group.scale.setScalar(1 + detail.pulse * (reduced ? .08 : Math.sin((1 - detail.pulse) * Math.PI) * .18));
      detail.group.rotation.z = reduced ? 0 : Math.sin(time * 6) * detail.pulse * .06;
    });
    glowMat.emissiveIntensity = .05 + detailGlow * .8;
    glimmer.intensity = 1 + pulse * 12 + detailGlow * 8;
    glimmer.color.set(state.feedback === "error" && pulse > .1 ? "#da7059" : "#edca79");
    const response = Math.max(pulse, detailGlow);
    if (world.waterUniforms) world.waterUniforms.pulse.value = reduced ? 0 : response;
    rings.forEach((ring, i) => { ring.visible = realm === "pantano"; ring.scale.setScalar(1 + (1 - response) * 5 + i * .6); ring.material.opacity = reduced ? 0 : response * .23; });
    gears.forEach(({ gear, side }) => { gear.rotation.z = side * (state.progress || 0) * Math.PI * 2 + (reduced ? 0 : side * pulse * .15); });
    gates.forEach(({ gate, side }) => { const target = side * (.57 + (state.progress || 0) * 1.15); gate.position.x = reduced ? target : THREE.MathUtils.damp(gate.position.x, target, 3, delta); });
  };
  if (portal) addGateway(world, realm);
}

function addGateway(world, realm) {
  const gate = new THREE.Group(); gate.position.set(0, 1.3, 3.1); world.root.add(gate);
  const grain = grainTexture(realm === "pantano" ? "wood" : "stone");
  const frame = material(realm === "pantano" ? "#596344" : "#b38c52", { map: grain, bumpMap: grain, bumpScale: .05, metalness: realm === "pantano" ? 0 : .45 });
  if (realm === "pantano") {
    for (const side of [-1, 1]) tube(gate, [[side * 2.6, -2, 0], [side * 2.1, -.4, 0], [side * 1.9, 1.7, -.1], [side * .6, 2.25, -.1], [0, 2.05, 0]], .15, frame);
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? -1 : 1, x = side * (1.3 + i % 3 * .22), y = 1.9 - (i % 4) * .3;
      tube(gate, [[x,y,0],[x-side*.2,y-.25,.12],[x-side*.15,y-.6,.07]], .016, frame);
    }
  } else if (realm === "duloc") {
    world.paperFolds = [];
    const paper = material("#dbc59b", { map: grainTexture("skin"), side: THREE.DoubleSide });
    const ink = material("#67533a");
    for (const side of [-1, 1]) {
      const wing = mesh(gate, new THREE.BoxGeometry(.6, 4.8, .22), frame, [side * 2.35, 0, 0]); wing.rotation.y = side * .3;
      for (let i = 0; i < 3; i++) mesh(gate, new THREE.BoxGeometry(.17, .32, .25), frame, [side * 2.35 + (i - 1) * .21, 2.5, 0]);
      const fold = new THREE.Group(); fold.position.set(side * 1.7, -1.7, -.25); gate.add(fold); world.paperFolds.push(fold);
      mesh(fold, new THREE.BoxGeometry(.72, 3.0, .035), paper, [0, 1.5, 0]);
      const roof = new THREE.Shape(); roof.moveTo(-.5,3); roof.lineTo(0,3.6); roof.lineTo(.5,3); roof.closePath();
      mesh(fold, new THREE.ShapeGeometry(roof), paper);
      for (let row = 0; row < 4; row++) mesh(fold, new THREE.PlaneGeometry(.14, .24), ink, [0, .7 + row * .55, .023]);
    }
    tube(gate, [[-2.2, 1.5, 0], [-1.2, 2.3, 0], [0, 2.65, 0], [1.2, 2.3, 0], [2.2, 1.5, 0]], .12, frame);
  } else {
    const rim = mesh(gate, new THREE.TorusGeometry(2.2, .13, 12, 80), frame); rim.scale.y = 1.18;
    const surface = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 } }, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 vUv;uniform float time;void main(){float d=length(vUv-.5);float wave=sin(d*75.-time*2.);gl_FragColor=vec4(.58,.7,.8,.05+max(0.,wave)*.1);}` });
    mesh(gate, new THREE.CircleGeometry(2.18, 64), surface).scale.y = 1.18;
    const tick = world.tick; world.tick = (...args) => { tick(...args); surface.uniforms.time.value = args[3] ? 0 : args[0]; };
  }
  world.gateway = gate;
}
