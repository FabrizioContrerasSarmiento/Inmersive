import * as THREE from "three";
import { grainTexture } from "./realmMaterials.js";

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
  const grain = grainTexture("stone");
  const material = mat(color, { map: grain, bumpMap: grain, bumpScale: .06 }); const geometry = new THREE.BoxGeometry(1.1, 0.55, 0.55);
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
    uniforms: { time: { value: 0 }, pulse: { value: 0 } },
    vertexShader: `varying vec2 vUv;uniform float time;void main(){vUv=uv;vec3 p=position;p.z+=sin(p.x*.9+time*.4)*.018+sin(p.y*1.3-time*.3)*.012;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 vUv;uniform float time;uniform float pulse;
      void main(){float wave=sin(vUv.x*140.+sin(vUv.y*80.+time*.4))*sin(vUv.y*180.-time*.25);
        float gleam=pow(max(0.,1.-abs(vUv.x-.5)*3.),8.);
        float ring=pow(max(0.,sin(length(vUv-.5)*350.-(1.-pulse)*35.)),12.)*pulse*exp(-length(vUv-.5)*25.);
        gl_FragColor=vec4(vec3(.025,.065,.055)+wave*.012+gleam*vec3(.065,.085,.045)+ring*vec3(.22,.21,.11),1.);}`,
  });
  world.waterUniforms = waterMaterial.uniforms;
  const water = mesh(root, new THREE.PlaneGeometry(40, 40, 40, 40), waterMaterial, 0, -0.6, 0); water.rotation.x = -Math.PI / 2;
  const grain = grainTexture("wood");
  const bark = mat("#57442d", { map: grain, bumpMap: grain, bumpScale: .09 }); const moss = mat("#435530");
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

  if (world.exploration) {
    const lantern = light(root, "#e2c475", 8, 0, 1.5, 2.5, 8);
    world.scene.fog.density = .09;
    world.tick = (time, delta, state, reduced, hovered, pointer = { x: 0, y: 0 }) => {
      lantern.position.set(pointer.x * 3, 1.5 + pointer.y, 2.5);
      lantern.intensity = 8 - (state.mistakes || 0) * 2;
      if (!reduced) waterMaterial.uniforms.time.value = time;
    };
    world.label = "Lecho del pantano: agua oscura, raíces retorcidas, árboles y una linterna cálida entre la niebla.";
    return;
  }

  const onion = new THREE.Group(); onion.position.set(0,.83,.15); root.add(onion); onion.userData.action = "examine";
  const outline = [[.02,-.76],[.28,-.73],[.64,-.55],[.92,-.24],[1.0,.12],[.87,.47],[.55,.76],[.23,1.0],[.12,1.29],[.035,1.43]];
  const profile = new THREE.CatmullRomCurve3(outline.map(([x,y]) => new THREE.Vector3(x,y,0))).getPoints(48).map(({x,y}) => new THREE.Vector2(x,y));
  const flesh = mat("#e9d7ae", { roughness: .52, emissive: "#e9bd65", emissiveIntensity: .06 });
  const heart = mesh(onion, new THREE.LatheGeometry(profile, 40), flesh); heart.scale.set(.42,.58,.42);
  const palette = ["#9b673e", "#ab794b", "#b98a59", "#c79a69", "#d2aa7b", "#dfbd91", "#e8cda7", "#f0dab9"];
  const skin = grainTexture("skin");
  const quarterGeometries = Array.from({length:4},(_,quarter)=>new THREE.LatheGeometry(profile,18,quarter*Math.PI/2+.018,Math.PI/2-.036));
  const seamMaterial = new THREE.LineBasicMaterial({color:"#f0c987",transparent:true,opacity:.42});
  const ribMaterial=mat("#d7a967",{emissive:"#e8be78",emissiveIntensity:.045});
  const layers=[];
  for(let layerIndex=0;layerIndex<8;layerIndex++){
    const shell=new THREE.Group();onion.add(shell);
    const shellScale=1-layerIndex*.067;shell.scale.set(shellScale,1-layerIndex*.045,shellScale);
    const material=mat(palette[layerIndex],{map:skin,bumpMap:skin,bumpScale:.025,side:THREE.DoubleSide,roughness:.62,emissive:"#d99f4d",emissiveIntensity:.025});
    const petals=quarterGeometries.map((geometry,quarter)=>{
      const pivot=new THREE.Group();shell.add(pivot);
      const surface=mesh(pivot,geometry,material);
      if(layerIndex===0){
        const seams=new THREE.LineSegments(new THREE.EdgesGeometry(geometry,26),seamMaterial);surface.add(seams);
        for(let rib=0;rib<2;rib++){
          const angle=quarter*Math.PI/2+.32+rib*.62;
          branch(pivot,profile.slice(2,-2).filter((_,point)=>point%3===0).map(point=>[Math.sin(angle)*(point.x+.012),point.y,Math.cos(angle)*(point.x+.012)]),.009,ribMaterial);
        }
      }
      return {pivot,direction:quarter*Math.PI/2+Math.PI/4};
    });
    layers.push({shell,material,petals});
  }
  const pageMaterial=mat("#efdcae",{emissive:"#f4c766",emissiveIntensity:.12,transparent:true,opacity:0,depthWrite:false});
  const pageCore=box(onion,pageMaterial,[.5,.66,.045],[0,.06,.39]);pageCore.rotation.z=-.08;
  for(let line=0;line<3;line++)box(pageCore,mat("#8b653d"),[.3,.018,.012],[0,.12-line*.12,.035]);
  const leafMat = mat("#5c7941", {side:THREE.DoubleSide});
  for (let i=0;i<3;i++) {
    const leaf = new THREE.Shape(); leaf.moveTo(0,0);leaf.quadraticCurveTo(.6, .4,.23,1.1);leaf.quadraticCurveTo(.1,.5,0,0);
    const sprout = mesh(onion,new THREE.ShapeGeometry(leaf),leafMat,0,1.2,0);sprout.rotation.y=i*2.1;sprout.rotation.z=(i-1)*.25;
  }
  for (let i=0;i<7;i++) branch(onion,[[0,-.7,0],[Math.sin(i)*.14,-.87,Math.cos(i)*.14],[Math.sin(i)*.26,-.95,Math.cos(i)*.26]],.012,bark);
  const magic = light(onion,"#ffd27d",0,0,.1,.25,5);
  const dust = motes(root,"#bfcc78",65,9);
  const layerMarks = Array.from({ length: 8 }, (_, i) => {
    const angle = i * Math.PI / 4;
    const marker=mesh(root,new THREE.TorusGeometry(.068,.014,8,18),mat("#51472b",{emissive:"#f0d184",emissiveIntensity:0}),Math.sin(angle)*1.12,.12,.15+Math.cos(angle)*.62);
    marker.rotation.x=Math.PI/2.25;return marker;
  });
  const opening=Array(8).fill(0);
  world.interactive.push(onion);
  world.tick=(time,delta,state,reduced,hovered,pointer={x:0,y:0})=>{
    layers.forEach(({material,petals},index)=>{
      const target = THREE.MathUtils.clamp(state.layerCount - index, 0, 1);
      opening[index]=reduced?target:THREE.MathUtils.damp(opening[index],target,5.5,delta);
      const peel=opening[index];
      petals.forEach(({pivot,direction},quarter)=>{
        const side=Math.sign(Math.sin(direction));
        const depth=Math.cos(direction);
        const distance=peel*(1.2+index*.035);
        pivot.position.set(side*distance,-peel*(.32+index*.014),depth*distance*.34);
        pivot.rotation.set(depth*peel*.62,(quarter%2?1:-1)*peel*.1,-side*peel*(.7+index*.018));
      });
      material.emissiveIntensity=.025+(index===state.layerCount&&hovered?.16:0)+(index<state.layerCount?.06:0);
      layerMarks[index].material.emissiveIntensity=index<state.layerCount?.95:index===state.layerCount&&hovered?.28:0;
      layerMarks[index].scale.setScalar(index===state.layerCount&&hovered?1.22:1);
    });
    onion.rotation.y=reduced?0:pointer.x*.075+(!reduced&&hovered?Math.sin(time*.8)*.028:0);
    onion.rotation.x=reduced?0:-pointer.y*.025;
    const completion=state.layerCount/8;
    flesh.emissiveIntensity=.06+completion*.48;magic.intensity=completion*11;
    pageCore.visible=state.solved;pageMaterial.opacity=state.solved?1:0;pageMaterial.emissiveIntensity=.12+(state.solved&&!reduced?Math.sin(time*2.1)*.08+.08:0);
    pageCore.position.y=.06+(state.solved&&!reduced?Math.sin(time*1.5)*.035:0);
    dust.material.uniforms.tint.value.set(state.layerCount ? "#e8d38c" : "#bfcc78");
    if(!reduced){waterMaterial.uniforms.time.value=time;dust.tick(delta,.055 + state.layerCount * .012);}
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
  const banners=[];const towers=[];
  box(root,dark,[30,.2,30],[0,-.65,0]);
  for(let x=-4;x<=4;x++) for(let z=-1;z<=4;z++) box(root,stone,[.95,.1,.95],[x,-.51,z]);
  for(const x of [-3.25,3.25]) {
    const tower=new THREE.Group();root.add(tower);tower.position.x=x;world.sides.push({object:tower,x});towers.push({object:tower,x});
    box(tower,stone,[.95,4.5,1.1],[0,1.5,-1.9]);
    for(let i=-1;i<=1;i++)box(tower,stone,[.2,.5,1.1],[i*.34,3.94,-1.9]);
    const banner=new THREE.Shape();banner.moveTo(-.45,.85);banner.lineTo(.45,.85);banner.lineTo(.45,-.8);banner.lineTo(0,-.6);banner.lineTo(-.45,-.8);banner.closePath();
    banners.push(mesh(tower,new THREE.ShapeGeometry(banner),mat("#743c35",{side:THREE.DoubleSide,emissive:"#a85b40",emissiveIntensity:0}),0,2.0,-1.26));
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
    const ringMaterial=new THREE.MeshBasicMaterial({color:"#e5c06e",transparent:true,opacity:.12,depthWrite:false});
    mesh(button,new THREE.TorusGeometry(.39,.022,8,32),ringMaterial,0,0,.17);
    buttons.push({object:button,material,kind,ringMaterial});world.interactive.push(button);
  });
  const solutionX={sol:0,corona:1.03,llave:-1.03};
  const statusLights=SYMBOLS.map((kind,index)=>{
    const material=mat("#5b503b",{emissive:"#ffd77c",emissiveIntensity:0});
    const lightMesh=mesh(panel,new THREE.SphereGeometry(.065,14,10),material,solutionX[kind],-.79,.38);
    lightMesh.scale.set(1.35,.6,.55);
    if(index<2)ray(panel,new THREE.MeshBasicMaterial({color:"#9b7940",transparent:true,opacity:.32}),[solutionX[kind],-.79,.34],[solutionX[SYMBOLS[index+1]],-.79,.34],.012);
    return lightMesh;
  });
  const scroll=new THREE.Group();scroll.position.set(0,-.38,.57);panel.add(scroll);
  box(scroll,mat("#ead7a4",{emissive:"#c9a45e",emissiveIntensity:.08}),[2.05,1.0,.025],[0,0,0]);
  for(const x of [-1.04,1.04])mesh(scroll,new THREE.CylinderGeometry(.07,.07,1.11,12),gold,x,0,.025);
  const decreeMark=symbolShape(scroll,"corona",mat("#865b39"),0,.1,.05);
  decreeMark.scale.setScalar(.55);
  for(let line=0;line<3;line++)box(scroll,mat("#806244"),[1.15,.022,.014],[0,.22-line*.18,.047]);
  const decreeFragments=[];
  for(let i=0;i<10;i++){
    const fragmentMaterial=new THREE.MeshBasicMaterial({color:i%2?"#efdca9":"#cfae72",transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false});
    const fragment=mesh(panel,new THREE.PlaneGeometry(.18+(i%3)*.055,.13+(i%2)*.05),fragmentMaterial,(i%5-2)*.34,-.2,.62);
    fragment.rotation.z=(i-4.5)*.11;decreeFragments.push({object:fragment,material:fragmentMaterial,direction:(i-4.5)/4.5});
  }
  let unroll=0;
  const dust=motes(root,"#bc9863",18,8);
  world.tick=(time,delta,state,reduced,hovered,pointer={x:0,y:0})=>{
    const wrong=state.feedback==="error";
    key.color.set(wrong?"#e77f66":"#ffe0aa");redLight.intensity=wrong?20:9;
    panel.rotation.z=!reduced&&wrong?Math.sin(time*30)*.014:0;
    panel.rotation.y=reduced?0:pointer.x*.025;panel.rotation.x=reduced?0:-pointer.y*.012;
    panel.position.x=!reduced&&wrong?Math.sin(time*34)*.035:0;
    towers.forEach(({object,x},index)=>{object.rotation.z=!reduced&&wrong?Math.sin(time*27+index)*.009*Math.sign(x):0;});
    unroll=reduced?Number(state.solved):THREE.MathUtils.damp(unroll,Number(state.solved),3,delta);
    panel.position.y=1.15+unroll*.22;
    banners.forEach((banner,index)=>{
      banner.scale.x=wrong?1.15:1-unroll*.12;
      banner.rotation.z=reduced?0:unroll*Math.sin(time*.9+index)*.09;
      banner.material.emissiveIntensity=wrong?.55:unroll*.13;
    });
    buttons.forEach(({object,material,kind,ringMaterial})=>{object.visible=!state.trial;const pressed=SYMBOLS.slice(0,state.symbolCount||0).includes(kind);material.emissiveIntensity=pressed?.72:hovered===kind?.2:0;object.position.z=pressed?.18:.25;ringMaterial.opacity=pressed?.88:hovered===kind?.42:.12;});
    statusLights.forEach((status,index)=>{const pulse=index===(state.symbolCount||0)&&hovered?1.12:1;status.material.emissiveIntensity=index<(state.symbolCount||0)?1.15:hovered===SYMBOLS[index]?.24:0;status.scale.set(1.35*pulse,.6*pulse,.55*pulse);});
    scroll.visible=unroll>.02;
    scroll.scale.y=Math.max(.02,unroll);
    scroll.rotation.z=unroll*(reduced?0:Math.sin(time*.7)*.035);
    decreeFragments.forEach(({object,material,direction},index)=>{
      const release=Math.max(0,(unroll-.48)/.52);object.visible=release>0;
      object.position.set(direction*release*(1.25+index*.035),-.2+release*(.45+Math.abs(direction)*.55),.62+release*.3);
      object.rotation.z=(index-4.5)*.11+release*direction*.75;material.opacity=release*.72;
    });
    gold.emissive.set("#c79e4d");gold.emissiveIntensity=unroll*.28;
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
  const glassMaterial=new THREE.ShaderMaterial({
    uniforms:{awakened:{value:0},alignment:{value:0},time:{value:0},pointer:{value:new THREE.Vector2()},turn:{value:0}},
    vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;uniform float awakened;uniform float alignment;uniform float time;uniform vec2 pointer;uniform float turn;
      void main(){vec2 q=p.xy;float edge=pow(abs(q.x),2.);float drift=sin(time*.42+turn*.08)*.035;
        float glint=smoothstep(.018,.085,abs(q.x*.68+q.y*.22-.18+drift-pointer.x*.08));
        float ripple=sin(length(q-pointer*.18)*19.-time*1.35)*(.006+.014*alignment);
        vec3 c=mix(vec3(.39,.45,.44),vec3(.075,.11,.16),edge*.82+(q.y+1.)*.19+ripple);
        c+=vec3(.18,.21,.18)*(1.-glint);c+=alignment*vec3(.15,.115,.045);c+=awakened*vec3(.29,.19,.045);
        gl_FragColor=vec4(c,1.);}`,
  });
  mesh(mirror,new THREE.ShapeGeometry(glassShape,40),glassMaterial,0,0,.07);
  const auraMaterial=new THREE.MeshBasicMaterial({color:"#ffe0a0",transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
  const aura=mesh(mirror,new THREE.RingGeometry(.91,1.05,64),auraMaterial,0,0,.045);aura.scale.y=1.28;
  // The reflection is made from miniature echoes of the swamp, Duloc and the book.
  const memories=new THREE.Group();memories.position.z=.092;mirror.add(memories);
  const memoryMaterials=[];
  function memoryMaterial(color){const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false});memoryMaterials.push(material);return material;}
  const swampMemory=mesh(memories,new THREE.CircleGeometry(.32,32),memoryMaterial("#769354"),-.3,-.42,0);swampMemory.scale.set(1.4,.45,1);
  for(const x of [-.58,-.32,-.08]) box(memories,memoryMaterial("#354b39"),[.035,.36,.01],[x,-.16,.005]);
  box(memories,memoryMaterial("#b77b54"),[.65,.33,.012],[.24,.32,.01]);
  for(const x of [-.05,.22,.49])box(memories,memoryMaterial("#d2b46d"),[.17,.17,.013],[x,.56,.02]);
  const bookMemory=box(memories,memoryMaterial("#e4d19e"),[.58,.28,.012],[.04,-.42,.03]);bookMemory.rotation.z=-.16;
  const shards=[];
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(Math.cos(a)*.79,Math.sin(a)*1.02);shape.lineTo(Math.cos(a+.75)*.79,Math.sin(a+.75)*1.02);shape.closePath();
    const material=memoryMaterial(i%2?"#f1dba1":"#a4b6ad");
    const shard=mesh(mirror,new THREE.ShapeGeometry(shape),material,0,0,.14+i*.001);
    const rim=new THREE.LineSegments(new THREE.EdgesGeometry(shard.geometry),new THREE.LineBasicMaterial({color:"#ffe8ac",transparent:true,opacity:0,depthWrite:false,depthTest:false}));
    rim.position.z=.014;shard.add(rim);
    shards.push({object:shard,angle:a,material,rim});
  }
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
  const reflectionLight=light(root,"#b9cbbd",0,0,1.6,1.2,5);
  const alignmentLight=new THREE.SpotLight("#ffe0a5",0,12,.38,.9,1.2);alignmentLight.position.set(0,1.6,.65);alignmentLight.target=mark;root.add(alignmentLight);
  const dust=motes(root,"#d1b48d",60,8);
  let angle=-3, resolvedAt=null;
  world.tick=(time,delta,state,reduced,hovered,pointer={x:0,y:0})=>{
    const target=state.solved?2:(state.previewAngle??state.angle??0);
    angle=reduced?target:THREE.MathUtils.damp(angle,target,9,delta);
    mirror.rotation.y=THREE.MathUtils.degToRad(angle*10);
    mirror.rotation.x=reduced?0:-pointer.y*.018;
    const incidence = 2+(angle-2)*.43;
    beam.aim([incidence,1.66,-2.08]);
    spark.position.x = incidence;
    gold.emissive.set("#b99449");gold.emissiveIntensity=hovered?.15:.02;
    const alignment=Math.max(0,1-Math.abs(angle-2)/7);
    const aligned=state.solved;
    if(aligned&&resolvedAt===null)resolvedAt=time;
    if(!aligned)resolvedAt=null;
    const reveal=aligned?(reduced?1:THREE.MathUtils.clamp((time-resolvedAt)/.5,0,1)):0;
    const fracture=aligned?(reduced?1:THREE.MathUtils.clamp((time-resolvedAt-.52)/.68,0,1)):0;
    glassMaterial.uniforms.awakened.value=Math.max(reveal, (state.progress || 0) * .65);
    glassMaterial.uniforms.alignment.value=alignment;
    glassMaterial.uniforms.time.value=reduced?0:time;
    glassMaterial.uniforms.pointer.value.set(reduced?0:pointer.x,reduced?0:pointer.y);
    glassMaterial.uniforms.turn.value=angle;
    beamMaterial.opacity=.18+alignment*.62;
    spark.intensity=aligned?7:alignment*2.4;
    reflectionLight.intensity=aligned?6:alignment*1.7;
    alignmentLight.intensity=aligned?12:alignment*3.5;
    auraMaterial.opacity=alignment*.12+reveal*.42;aura.scale.set(1+reveal*.08,1.28+reveal*.12,1);
    mark.scale.setScalar(1+alignment*(reduced?.08:.08+Math.sin(time*4)*.045));
    memoryMaterials.forEach(material=>{material.opacity=reveal*.68;});
    shards.forEach(({object,angle:direction,material,rim},index)=>{
      object.visible=fracture>0 && !state.trial;
      object.position.x=Math.cos(direction)*fracture*.48;
      object.position.y=Math.sin(direction)*fracture*.58;
      object.position.z=.14+fracture*(.08+(index%3)*.035);
      object.rotation.z=fracture*(Math.sin(direction*4)*.25);
      object.rotation.x=fracture*Math.cos(direction)*.26;
      object.rotation.y=fracture*Math.sin(direction)*.32;
      material.opacity=fracture*.46;
      rim.material.opacity=fracture*.72;
    });
    world.flames.forEach(({flame,inner,glow},i)=>{const flicker=reduced?1:1+Math.sin(time*2.2+i)*.08;flame.scale.y=flicker;inner.scale.y=flicker;glow.intensity=12*flicker;});
    if(!reduced)dust.tick(delta,.16+alignment*.12);
  };
  world.particles=dust;world.label="Castillo del Dragón: altar de piedra, antorchas y un espejo ovalado ornamentado que refleja un haz hacia una marca dorada.";
}

function tower(world) {
  const root = world.root;
  world.scene.background = new THREE.Color("#080709");
  world.scene.fog = new THREE.FogExp2("#171018", .09);
  world.scene.add(new THREE.HemisphereLight("#7f7287", "#100d12", .42));
  const stone = mat("#302a30"), scorched = mat("#171319"), iron = mat("#50433a");
  stoneWall(root, "#29232a", -3, 10, 8);
  box(root, scorched, [30, .35, 30], [0, -.7, 0]);
  for (const x of [-3.2, 3.2]) {
    mesh(root, new THREE.CylinderGeometry(.38, .48, 9, 9), stone, x, 3, -1.7);
    for (let step = 0; step < 9; step++) box(root, stone, [1.7, .22, .55], [x + (x < 0 ? .4 : -.4), step * .35 - .5, -step * .35 + .2]);
    box(root, iron, [.65, .13, .5], [x * .75, .5, 0]);
  }
  const fire = light(root, "#ff9b50", 3, 0, 3.8, .5, 14);
  const emberMaterial = mat("#8c3d1d", { emissive: "#e86322", emissiveIntensity: .35 });
  for (let i = 0; i < 14; i++) box(root, emberMaterial, [.08 + (i % 3) * .05, .04, .13], [Math.sin(i * 3.4) * 3.4, -.48, Math.cos(i * 2.7) * 2.6]);
  const dust = motes(root, "#ef9750", 68, 8);
  world.tick = (time, delta, state, reduced) => {
    fire.intensity = reduced ? state.fire ? 20 : 3 : THREE.MathUtils.damp(fire.intensity, state.fire ? 28 : 3, 3, delta);
    emberMaterial.emissiveIntensity = state.fire ? .9 : .3;
    if (!reduced) dust.tick(delta, .14);
  };
  world.particles = dust;
  world.label = "Interior de la torre del dragón: escaleras de piedra quemada, columnas, humo y brasas bajo ráfagas de luz cálida.";
}

export function createChapterWorld(scene, chapterId) {
  const root=new THREE.Group();scene.add(root);
  const world={scene,root,exploration:["luciernagas", "bosque"].includes(chapterId),interactive:[],flames:[],sides:[],tick:()=>{}};
  ({luciernagas:swamp,bosque:swamp,pantano:swamp,duloc,guardias:duloc,torre:tower,castillo:castle}[chapterId])(world);
  return world;
}
