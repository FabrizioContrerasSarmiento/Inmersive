import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...extra });
function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material); object.position.set(x, y, z); parent.add(object); return object;
}
function box(parent, material, dimensions, position) { return mesh(parent, new THREE.BoxGeometry(...dimensions), material, ...position); }
function branch(parent, points, radius, material) {
  return mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 18, radius, 5, false), material);
}
function light(parent, color, intensity, x, y, z, distance = 18) {
  const object = new THREE.PointLight(color, intensity, distance); object.position.set(x, y, z); parent.add(object); return object;
}
function ray(parent, material, start, end, radius = 0.025) {
  const object = mesh(parent, new THREE.CylinderGeometry(radius, radius, 1, 8), material);
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
  function aim(next) {
    b.set(...next); object.position.copy(a).add(b).multiplyScalar(0.5);
    object.scale.y = a.distanceTo(b);
    object.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
  }
  aim(end); return { object, aim };
}
function motes(parent, color, count, spread) {
  const geometry = new THREE.BufferGeometry(); const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { positions[i * 3] = (Math.random() - 0.5) * spread; positions[i * 3 + 1] = Math.random() * 4; positions[i * 3 + 2] = (Math.random() - 0.5) * 6; }
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tint: { value: new THREE.Color(color) }, ratio: { value: 1 } },
    vertexShader: `uniform float ratio; void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(9.*ratio,25.*ratio/-p.z);}`,
    fragmentShader: `uniform vec3 tint;void main(){float a=(1.-smoothstep(.05,.5,length(gl_PointCoord-.5)))*.65;gl_FragColor=vec4(tint,a);}`,
  });
  const points = new THREE.Points(geometry, material); parent.add(points);
  return { points, material, tick(delta, speed) { for (let i = 1; i < positions.length; i += 3) { positions[i] += delta * speed; if (positions[i] > 4) positions[i] = 0; } geometry.attributes.position.needsUpdate = true; } };
}
function stoneWall(parent, color, z, width = 9, height = 5) {
  const material = mat(color); const geometry = new THREE.BoxGeometry(1.1, 0.55, 0.55);
  for (let row = 0; row < height * 1.7; row++) for (let column = 0; column < width; column++) {
    const stone = mesh(parent, geometry, material, (column - width / 2) * 1.14 + (row % 2) * 0.5, row * 0.59 - 0.1, z);
    stone.rotation.z = Math.sin(column * 13 + row) * 0.012;
  }
}

function swamp(world) {
  const root = world.root;
  world.scene.background = new THREE.Color("#111c14");
  world.scene.fog = new THREE.FogExp2("#253a25", 0.055);
  world.scene.add(new THREE.HemisphereLight("#bdc897", "#10251c", 1.5));
  light(root, "#ffe0a5", 32, -2, 4, 3);
  light(root, "#79995a", 14, 3, 2, -2);
  const waterMaterial = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform float time;
      void main(){float wave=sin(vUv.x*140.+sin(vUv.y*80.+time*.4))*sin(vUv.y*180.-time*.25);
        float gleam=pow(max(0.,1.-abs(vUv.x-.5)*3.),8.);
        gl_FragColor=vec4(vec3(.035,.085,.067)+wave*.007+gleam*vec3(.06,.075,.022),1.);}`,
  });
  const water = mesh(root, new THREE.PlaneGeometry(40, 40), waterMaterial, 0, -0.6, 0); water.rotation.x = -Math.PI / 2;
  const bark = mat("#302d20"); const moss = mat("#435530");
  for (const [i, x, z] of [[0,-3.6,-1],[1,3.8,-2],[2,-5,-4],[3,5,-5],[4,-2.4,-5],[5,1.8,-6]]) {
    branch(root, [[x,-0.6,z],[x+0.2,1.2,z],[x-0.35,3.3,z],[x+0.15,6,z]], 0.22 + i * 0.013, bark);
    for (let j = 0; j < 3; j++) {
      branch(root, [[x,0,z],[x+(j-1)*0.6,-0.2,z+0.5],[x+(j-1)*1.2,-0.58,z+1.4]], 0.13, bark);
      branch(root, [[x,2.5+j*.6,z],[x+(j%2?1:-1)*1.2,3.3+j*.5,z+.2],[x+(j%2?1:-1)*2,4+j*.4,z-.2]], 0.07, bark);
    }
  }
  for (let i = 0; i < 12; i++) {
    const pad = mesh(root, new THREE.CircleGeometry(.17 + (i%3)*.05, 18), moss, Math.sin(i*3)*3.3, -.58, Math.cos(i*2)*2.5);
    pad.rotation.x = -Math.PI/2;
  }
  const stump = mesh(root, new THREE.CylinderGeometry(.8, 1.02, .65, 11), bark, 0, -.28, .15);
  stump.rotation.z = .035;
  mesh(root, new THREE.CylinderGeometry(.75,.77,.035,24), mat("#51472d"),0,.06,.15);

  const onion = new THREE.Group(); onion.position.set(0,.83,.15); root.add(onion); onion.userData.action = "examine";
  const outline = [[.02,-.76],[.28,-.73],[.64,-.55],[.92,-.24],[1.0,.12],[.87,.47],[.55,.76],[.23,1.0],[.12,1.29],[.035,1.43]];
  const profile = new THREE.CatmullRomCurve3(outline.map(([x,y]) => new THREE.Vector3(x,y,0))).getPoints(48).map(({x,y}) => new THREE.Vector2(x,y));
  const skin = mat("#b68858", { roughness: .65, side: THREE.DoubleSide, emissive: "#b27a2a", emissiveIntensity: .03 });
  const flesh = mat("#e9d7ae", { roughness: .52, emissive: "#e9bd65", emissiveIntensity: .06 });
  const heart = mesh(onion, new THREE.LatheGeometry(profile, 48), flesh); heart.scale.set(.7,.9,.7);
  const petals = [];
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const petal = new THREE.Group(); onion.add(petal);
    mesh(petal, new THREE.LatheGeometry(profile, 12, angle + .025, Math.PI / 4 - .05), i%2 ? skin : mat("#c69b6a", {side:THREE.DoubleSide, roughness:.7}));
    for (let rib=0; rib<3; rib++) {
      const a=angle+.14+rib*.21;
      branch(petal, profile.slice(1,-1).map(p=>[Math.sin(a)*(p.x+.008),p.y,Math.cos(a)*(p.x+.008)]),.008,mat("#e8bd85"));
    }
    petals.push({ object: petal, angle });
  }
  const leafMat = mat("#5c7941", {side:THREE.DoubleSide});
  for (let i=0;i<3;i++) {
    const leaf = new THREE.Shape(); leaf.moveTo(0,0);leaf.quadraticCurveTo(.6, .4,.23,1.1);leaf.quadraticCurveTo(.1,.5,0,0);
    const sprout = mesh(onion,new THREE.ShapeGeometry(leaf),leafMat,0,1.2,0);sprout.rotation.y=i*2.1;sprout.rotation.z=(i-1)*.25;
  }
  for (let i=0;i<7;i++) branch(onion,[[0,-.7,0],[Math.sin(i)*.14,-.87,Math.cos(i)*.14],[Math.sin(i)*.26,-.95,Math.cos(i)*.26]],.012,bark);
  const magic = light(onion,"#ffd27d",0,0,.1,.25,5);
  const dust = motes(root,"#bfcc78",65,9);
  let opening=0;
  world.interactive.push(onion);
  world.tick=(time,delta,state,reduced,hovered)=>{
    opening = reduced ? Number(state.solved) : THREE.MathUtils.damp(opening,Number(state.solved),4,delta);
    petals.forEach(({object,angle})=>{object.position.set(Math.sin(angle)*opening*.72,-opening*.2,Math.cos(angle)*opening*.72);object.rotation.set(Math.cos(angle)*opening*.32,0,-Math.sin(angle)*opening*.32);});
    skin.emissiveIntensity = hovered ? .23 : .03;
    onion.rotation.y = !reduced && hovered ? Math.sin(time*.8)*.035 : 0;
    flesh.emissiveIntensity=.06+opening*.38;magic.intensity=opening*8;
    if(!reduced){waterMaterial.uniforms.time.value=time;dust.tick(delta,.055);}
  };
  world.particles=dust; world.label="Agua oscura, árboles con raíces y una cebolla de ocho capas sobre un tronco.";
}

export const SYMBOLS = ["sol", "corona", "llave"];
export function symbolShape(parent, kind, material, x, y, z) {
  const group=new THREE.Group();group.position.set(x,y,z);parent.add(group);
  if(kind==="sol") {
    const disc=mesh(group,new THREE.CylinderGeometry(.16,.16,.04,24),material);disc.rotation.x=Math.PI/2;
    for(let i=0;i<8;i++){const a=i*Math.PI/4;const spoke=box(group,material,[.035,.1,.05],[Math.sin(a)*.27,Math.cos(a)*.27,0]);spoke.rotation.z=-a;}
  } else if(kind==="corona") {
    const shape=new THREE.Shape();shape.moveTo(-.31,-.18);shape.lineTo(-.37,.2);shape.lineTo(-.13,.02);shape.lineTo(0,.32);shape.lineTo(.13,.02);shape.lineTo(.37,.2);shape.lineTo(.31,-.18);shape.closePath();
    mesh(group,new THREE.ExtrudeGeometry(shape,{depth:.045,bevelEnabled:false}),material);
    box(group,material,[.65,.045,.065],[0,-.22,0]);
  } else {
    const handle=mesh(group,new THREE.TorusGeometry(.13,.035,8,24),material,-.15,.16,0);
    handle.rotation.z=.3;
    const stem=box(group,material,[.055,.44,.065],[.035,-.06,0]);stem.rotation.z=.6;
    box(group,material,[.18,.065,.065],[.18,-.2,0]);
  }
  return group;
}

function duloc(world) {
  const root=world.root;
  world.scene.background=new THREE.Color("#211719");world.scene.fog=new THREE.FogExp2("#332627",.042);
  world.scene.add(new THREE.HemisphereLight("#dfc79b","#242124",1.45));
  const key=light(root,"#ffe0aa",38,-3,5,4);
  const redLight=light(root,"#c36147",9,3,2,2);
  stoneWall(root,"#77705f",-2.4);
  const stone=mat("#6c6456");const dark=mat("#38332a");const gold=mat("#bd974f",{metalness:.55,roughness:.35});
  box(root,dark,[30,.2,30],[0,-.65,0]);
  for(let x=-4;x<=4;x++) for(let z=-1;z<=4;z++) box(root,stone,[.95,.1,.95],[x,-.51,z]);
  for(const x of [-3.25,3.25]) {
    const tower=new THREE.Group();root.add(tower);tower.position.x=x;world.sides.push({object:tower,x});
    box(tower,stone,[.95,4.5,1.1],[0,1.5,-1.9]);
    for(let i=-1;i<=1;i++)box(tower,stone,[.2,.5,1.1],[i*.34,3.94,-1.9]);
    const banner=new THREE.Shape();banner.moveTo(-.45,.85);banner.lineTo(.45,.85);banner.lineTo(.45,-.8);banner.lineTo(0,-.6);banner.lineTo(-.45,-.8);banner.closePath();
    mesh(tower,new THREE.ShapeGeometry(banner),mat("#743c35",{side:THREE.DoubleSide}),0,2.0,-1.26);
    box(tower,gold,[1.1,.045,.07],[0,2.85,-1.2]);
    const crest=symbolShape(tower,"corona",gold,0,2.1,-1.2);crest.scale.setScalar(.7);
  }
  world.layout=(portrait)=>world.sides.forEach(({object,x})=>{object.position.set(portrait?Math.sign(x)*1.46:x,portrait?1.3:0,0);object.scale.setScalar(portrait?.62:1);});
  const panel=new THREE.Group();panel.position.set(0,1.15,.25);root.add(panel);
  box(panel,dark,[3.5,2.25,.38],[0,0,0]);
  for(const x of [-1.72,1.72])box(panel,gold,[.08,2.27,.1],[x,0,.24]);
  for(const y of [-1.1,1.1])box(panel,gold,[3.5,.08,.1],[0,y,.24]);
  box(root,stone,[3.75,.23,1.3],[0,-.05,.25]);
  box(root,dark,[2.7,.4,.9],[0,-.35,.25]);
  symbolShape(panel,"corona",gold,0,.72,.26).scale.setScalar(.55);
  const buttons=[];
  ["llave","sol","corona"].forEach((kind,i)=>{
    const button=new THREE.Group();button.position.set((i-1)*1.03,-.12,.25);button.userData.action=kind;panel.add(button);
    const material=mat("#84745a",{emissive:"#9b6b2e",emissiveIntensity:0});
    box(button,material,[.85,.94,.18],[0,0,0]);symbolShape(button,kind,gold,0,0,.14);
    buttons.push({object:button,material,kind});world.interactive.push(button);
  });
  const scroll=new THREE.Group();scroll.position.set(0,-.6,.55);panel.add(scroll);
  box(scroll,mat("#ead7a4"),[1.8,.38,.025],[0,0,0]);
  for(const x of [-.92,.92])mesh(scroll,new THREE.CylinderGeometry(.055,.055,.48,12),gold,x,0,0);
  const dust=motes(root,"#bc9863",18,8);
  world.tick=(time,delta,state,reduced,hovered)=>{
    const wrong=state.feedback==="error";
    key.color.set(wrong?"#e77f66":"#ffe0aa");redLight.intensity=wrong?20:9;
    panel.rotation.z=!reduced&&wrong?Math.sin(time*30)*.012:0;
    buttons.forEach(({object,material,kind})=>{const pressed=SYMBOLS.slice(0,state.symbolCount||0).includes(kind);material.emissiveIntensity=pressed?.65:hovered===kind?.16:0;object.position.z=pressed?.20:.25;});
    scroll.visible=Boolean(state.solved);
    if(!reduced)dust.tick(delta,.012);
  };
  world.particles=dust;world.label="Plaza de piedra de Duloc, torres y estandartes rojos; un mecanismo real con tres símbolos grabados.";
}

function castle(world) {
  const root=world.root;
  world.scene.background=new THREE.Color("#151219");world.scene.fog=new THREE.FogExp2("#211c22",.055);
  world.scene.add(new THREE.HemisphereLight("#9c9fae","#161018",1.3));
  light(root,"#f8c995",27,0,4,4);
  stoneWall(root,"#393841",-2.5);
  const stone=mat("#44404a");const gold=mat("#b9955c",{metalness:.7,roughness:.3});
  box(root,mat("#25242b"),[30,.3,30],[0,-.67,0]);
  box(root,stone,[3.3,.3,1.9],[0,-.36,.05]);box(root,stone,[2.75,.26,1.55],[0,-.09,.05]);
  for(const x of [-2.6,2.6]){
    const torch=new THREE.Group();root.add(torch);world.sides.push({object:torch,x});
    box(torch,stone,[.65,4.8,.75],[x,1.7,-1.8]);
    branch(torch,[[x,1,-1.4],[x,1,-.95],[x,1.65,-.85]],.065,gold);
    const flame=mesh(torch,new THREE.ConeGeometry(.16,.62,7),new THREE.MeshBasicMaterial({color:"#d6863e",transparent:true,opacity:.85}),x,1.94,-.85);
    const inner=mesh(torch,new THREE.ConeGeometry(.07,.39,7),new THREE.MeshBasicMaterial({color:"#ffdb94"}),x,1.91,-.68);
    const glow=light(torch,"#f3a455",12,x,1.9,-.75,6);world.flames.push({flame,inner,glow});
  }
  world.layout=(portrait)=>world.sides.forEach(({object,x})=>{object.position.x=portrait?Math.sign(x)*1.65-x:0;});
  const mirror=new THREE.Group();mirror.position.set(0,1.42,.25);root.add(mirror);mirror.userData.action="mirror";world.interactive.push(mirror);
  const frame=new THREE.Shape();frame.absellipse(0,0,1.0,1.34,0,Math.PI*2,false,0);
  const hole=new THREE.Path();hole.absellipse(0,0,.82,1.12,0,Math.PI*2,true,0);frame.holes.push(hole);
  mesh(mirror,new THREE.ExtrudeGeometry(frame,{depth:.12,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.045,bevelThickness:.035,curveSegments:40}),gold);
  const glassShape=new THREE.Shape();glassShape.absellipse(0,0,.83,1.13,0,Math.PI*2,false,0);
  const glass=mesh(mirror,new THREE.ShapeGeometry(glassShape,40),new THREE.ShaderMaterial({
    uniforms:{awakened:{value:0}},
    vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;uniform float awakened;void main(){float edge=pow(abs(p.x),2.);float glint=smoothstep(.01,.09,abs(p.x*.7+p.y*.22-.2));vec3 c=mix(vec3(.38,.44,.44),vec3(.09,.14,.18),edge*.8+(p.y+1.)*.2);c+=vec3(.2,.21,.17)*(1.-glint);c+=awakened*vec3(.27,.18,.045);gl_FragColor=vec4(c,1.);}`,
  }),0,0,.07);
  for(const sign of [-1,1])for(const y of [-.84,.84]){
    const points=[];for(let i=0;i<=32;i++){const a=i*.22;const r=.22*(1-i/40);points.push([sign*(.95+Math.cos(a)*r),y+Math.sin(a)*r,.1]);}
    branch(mirror,points,.025,gold);
  }
  symbolShape(mirror,"corona",gold,0,1.5,.05).scale.setScalar(.72);
  for(const x of [-.58,.58])branch(root,[[x,.05,.2],[x,.4,.2],[x*.65,.6,.2]],.055,gold);
  const mark=box(root,gold,[.27,.27,.09],[2.0,1.66,-2.13]);mark.rotation.z=Math.PI/4;
  const beamMaterial=new THREE.MeshBasicMaterial({color:"#f2d797",transparent:true,opacity:.6,depthWrite:false});
  ray(root,beamMaterial,[-2.3,2.7,1.5],[0,1.42,.35],.015);
  const beam=ray(root,beamMaterial,[0,1.42,.35],[0,1.66,-2.08],.022);
  const spark=light(root,"#ffc879",0,2,1.66,-1.7,4);
  const dust=motes(root,"#d1b48d",60,8);
  let angle=-3;
  world.tick=(time,delta,state,reduced,hovered)=>{
    angle=reduced?state.angle:THREE.MathUtils.damp(angle,state.angle,9,delta);
    mirror.rotation.y=THREE.MathUtils.degToRad(angle*10);
    beam.aim([2+(angle-2)*.43,1.66,-2.08]);
    gold.emissive.set("#b99449");gold.emissiveIntensity=hovered?.15:.02;
    const aligned=state.solved;glass.material.uniforms.awakened.value=aligned?1:0;spark.intensity=aligned?6:0;
    world.flames.forEach(({flame,inner,glow},i)=>{const flicker=reduced?1:1+Math.sin(time*2.2+i)*.08;flame.scale.y=flicker;inner.scale.y=flicker;glow.intensity=12*flicker;});
    if(!reduced)dust.tick(delta,.16);
  };
  world.particles=dust;world.label="Castillo del Dragón: altar de piedra, antorchas y un espejo ovalado ornamentado que refleja un haz hacia una marca dorada.";
}

export function createChapterWorld(scene, chapterId) {
  const root=new THREE.Group();scene.add(root);
  const world={scene,root,interactive:[],flames:[],sides:[],tick:()=>{}};
  ({pantano:swamp,duloc,castillo:castle}[chapterId])(world);
  return world;
}
