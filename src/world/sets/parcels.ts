import {
  BoxGeometry, Color, FogExp2, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, Object3D,
  PlaneGeometry, PointLight, Scene, ShaderMaterial, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { beam, canvas, gloss, glowPoints, letterMaterials, studio, sun, type Kit, type WorldSet } from "../kit";
import { Word } from "../letters";
import { mix, rng, smooth } from "../noise";

const COLS = 20;
const ROWS = 5;

/** Predictive Sales: a warehouse at sunrise. One parcel for each of a hundred customers; three will be back. */
export function makeParcels(kit: Kit): WorldSet {
  const scene = new Scene();
  scene.background = new Color("#d9b8a0");
  scene.fog = new FogExp2("#cfae9c", 0.014);
  scene.environment = studio(kit.renderer, "#c9cbd6", "#5b4d46", [
    { at: [-16, 9, 4], size: [6, 12], color: "#ffd9a0", power: 9 },
    { at: [14, 10, 8], size: [7, 9], color: "#a9ccff", power: 5 },
    { at: [0, 15, 0], size: [14, 4], color: "#fff0dc", power: 3 },
  ]);
  scene.environmentIntensity = 0.55;
  scene.add(new HemisphereLight("#c5d6f2", "#6a584c", 0.75), sun("#ffcf98", 2.9, [-17, 13, 12], [1, 2, -3], 17, kit.small ? 1024 : 2048));

  const floor = new Mesh(new PlaneGeometry(90, 70), new MeshStandardMaterial({
    map: kit.tex("/tex/concrete_floor_diff.webp", { repeat: [9, 7], color: true }), normalMap: kit.tex("/tex/concrete_floor_nor_gl.webp", { repeat: [9, 7] }), roughnessMap: kit.tex("/tex/concrete_floor_rough.webp", { repeat: [9, 7] }), color: "#b9b2ad", roughness: 0.7,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -14;
  floor.receiveShadow = true;
  scene.add(floor);
  gloss(floor, { res: kit.small ? 512 : 1024, strength: 0.6, blur: 3.4, bump: 0.05, fresnel: 0.72 });
  const paint = new MeshStandardMaterial({ color: "#f3b21c", roughness: 0.7 });
  for (const z of [2.3, 2.75]) {
    const m = new Mesh(new PlaneGeometry(60, 0.16), paint);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.012, z);
    m.receiveShadow = true;
    scene.add(m);
  }

  // Cardboard, drawn once: fibre, a strip of tape, a shipping label
  const card = canvas(512, 512, (c) => {
    c.fillStyle = "#b8946b";
    c.fillRect(0, 0, 512, 512);
    const r = rng(6);
    for (let i = 0; i < 15000; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "84,52,26" : "232,190,142"},${r() * 0.16})`;
      c.fillRect(r() * 512, r() * 512, 2 + r() * 18, 1);
    }
    for (let x = 0; x < 512; x += 6) {
      c.fillStyle = "rgba(70,40,18,.045)";
      c.fillRect(x, 0, 2, 512);
    }
    c.fillStyle = "rgba(226,190,140,.75)";
    c.fillRect(214, 0, 84, 512);
    c.fillStyle = "rgba(90,56,28,.5)";
    c.fillRect(255, 0, 3, 512);
    c.fillStyle = "#f7f2e8";
    c.fillRect(318, 296, 158, 172);
    c.fillStyle = "#26201b";
    for (let i = 0; i < 26; i++) c.fillRect(330 + i * 5.2, 312, r() < 0.5 ? 2 : 3.6, 62);
    for (let i = 0; i < 4; i++) c.fillRect(330, 390 + i * 17, 60 + r() * 70, 7);
    c.strokeStyle = "rgba(70,40,18,.55)";
    c.lineWidth = 7;
    c.strokeRect(0, 0, 512, 512);
  });
  const N = COLS * ROWS;
  const heat = new Float32Array(N);
  const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.025);
  const heatAttr = new InstancedBufferAttribute(heat, 1);
  geo.setAttribute("aH", heatAttr);
  const cardMat = new MeshStandardMaterial({ map: card, roughness: 0.88 });
  cardMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aH; varying float vHeat; varying vec3 vB;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvHeat=aH; vB=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vHeat; varying vec3 vB;").replace(
      "#include <opaque_fragment>",
      `{ vec3 q=abs(vB); float edge=max(max(min(q.x,q.y),min(q.y,q.z)),min(q.x,q.z)); float seam=smoothstep(.025,.0,abs(vB.x))*step(.3,q.z+q.y*.6);
        float h=max(vHeat,0.); outgoingLight*=mix(1.,.5,clamp(-vHeat,0.,1.)); outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.7,1.3,.6)+vec3(.35,.2,.03),h*.7); outgoingLight+=vec3(2.5,1.5,.36)*h*(smoothstep(.43,.5,edge)*.75+seam); }
      #include <opaque_fragment>`,
    );
  };
  const boxes = new InstancedMesh(geo, cardMat, N);
  boxes.castShadow = boxes.receiveShadow = true;
  boxes.frustumCulled = false;
  const r = rng(19);
  const rack = new Group();
  scene.add(rack);
  rack.add(boxes);
  const PX = 1.42;
  const PY = 1.86;
  const spots = Array.from({ length: N }, (_, i) => {
    const c = i % COLS;
    const row = Math.floor(i / COLS);
    const w = 0.92 + r() * 0.36;
    const h = 0.8 + r() * 0.62;
    return { at: new Vector3((c - (COLS - 1) / 2) * PX + (r() - 0.5) * 0.08, 0.28 + row * PY + h / 2, (r() - 0.5) * 0.3), size: new Vector3(w, h, 1.05 + r() * 0.3), ry: (r() - 0.5) * 0.16 };
  });
  const tint = new Color();
  spots.forEach((_, i) => {
    tint.setHSL(0.09 + r() * 0.02, 0.06 + r() * 0.12, 0.66 + r() * 0.26);
    boxes.setColorAt(i, tint);
  });

  // Pallet racking
  const beams: BoxGeometry[] = [];
  const posts: BoxGeometry[] = [];
  const width = COLS * PX + 0.4;
  for (let row = 0; row <= ROWS; row++) for (const z of [0.72, -0.72]) beams.push(new BoxGeometry(width, 0.17, 0.09).translate(0, 0.17 + row * PY, z));
  const decks: BoxGeometry[] = [];
  for (let row = 0; row < ROWS; row++) decks.push(new BoxGeometry(width, 0.05, 1.5).translate(0, 0.25 + row * PY, 0));
  for (let c = 0; c <= COLS / 4; c++) for (const z of [0.76, -0.76]) posts.push(new BoxGeometry(0.15, ROWS * PY + 1.2, 0.13).translate((c - COLS / 8) * PX * 4, (ROWS * PY + 1.2) / 2, z));
  const orange = new MeshStandardMaterial({ color: "#d9631f", roughness: 0.42, metalness: 0.25 });
  const blue = new MeshStandardMaterial({ color: "#1d4f7c", roughness: 0.42, metalness: 0.35 });
  for (const [g, m] of [[beams, orange], [posts, blue], [decks, new MeshStandardMaterial({ color: "#7e6048", roughness: 0.9 })]] as const) {
    const mesh = new Mesh(mergeGeometries(g), m);
    mesh.castShadow = mesh.receiveShadow = true;
    rack.add(mesh);
  }
  rack.position.z = -4.6;

  // More aisles behind, and tall windows with the sun in them
  const far = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ map: card, roughness: 0.9 }), 520);
  const o = new Object3D();
  for (let i = 0; i < 520; i++) {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(r() * 6);
    o.position.set(side * (16.6 + r() * 0.4), 0.8 + row * 1.9, 4 - Math.floor(r() * 26) * 1.5);
    o.scale.set(1.3 + r() * 0.3, 0.9 + r() * 0.7, 1.1 + r() * 0.3);
    o.rotation.y = (r() - 0.5) * 0.1;
    o.updateMatrix();
    far.setMatrixAt(i, o.matrix);
    tint.setHSL(0.07, 0.25, 0.5 + r() * 0.3);
    far.setColorAt(i, tint);
  }
  far.frustumCulled = false;
  far.receiveShadow = true;
  scene.add(far);
  const shelf: BoxGeometry[] = [];
  for (const s of [-1, 1]) {
    for (let row = 0; row < 7; row++) shelf.push(new BoxGeometry(0.1, 0.16, 42).translate(s * 15.7, 0.2 + row * 1.9, -15));
    for (let k = 0; k < 11; k++) shelf.push(new BoxGeometry(0.16, 12.6, 0.16).translate(s * 15.7, 6.3, 5 - k * 4));
  }
  scene.add(new Mesh(mergeGeometries(shelf), orange));
  const dawn = new Mesh(new PlaneGeometry(64, 24), new ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; void main(){ vec2 g=vec2(vUv.x*22.,vUv.y*7.); vec2 f=fract(g); float pane=smoothstep(.03,.06,f.x)*smoothstep(.97,.94,f.x)*smoothstep(.03,.07,f.y)*smoothstep(.97,.93,f.y); float bay=step(.09,fract(vUv.x*5.5)); float s=length((vUv-vec2(.36,.62))*vec2(2.4,1.)); vec3 sky=mix(vec3(2.0,1.45,.95),vec3(.62,.62,.74),smoothstep(0.,.6,s)); sky+=vec3(3.4,2.2,1.)*smoothstep(.09,.03,s); gl_FragColor=vec4(mix(vec3(.16,.14,.15),sky,pane*bay*step(.22,vUv.y)),1.); }`,
  }));
  dawn.position.set(0, 12, -33);
  scene.add(dawn);
  const trusses: BoxGeometry[] = [];
  for (let i = 0; i < 9; i++) trusses.push(new BoxGeometry(50, 0.5, 0.3).translate(0, 14.6, 4 - i * 4.6), new BoxGeometry(50, 0.14, 0.3).translate(0, 13.4, 4 - i * 4.6));
  scene.add(new Mesh(mergeGeometries(trusses), new MeshStandardMaterial({ color: "#4a4a52", roughness: 0.7, metalness: 0.4 })));
  const rays = [-6, 1, 8].map((x) => beam(new Vector3(x - 9, 15, -20), new Vector3(x + 5, 0, 4), 1, 2.4, "#ffcf8a", 0.13));
  rays.forEach((b) => scene.add(b.mesh));
  const dust = glowPoints(kit.small ? 120 : 260);
  for (let i = 0; i < dust.pos.count; i++) {
    dust.pos.setXYZ(i, (r() - 0.5) * 24, r() * 9, -3 + r() * 12);
    dust.col.setXYZW(i, 0.5, 0.34, 0.16, 0.05 + r() * 0.08);
    dust.blink.setXY(i, 0.3 + r() * 0.6, r() * 6.28);
  }
  scene.add(dust.points);

  // The three that come back
  let picks = [47, 72, 91];
  const lamps = picks.map(() => {
    const l = new PointLight("#ffb52e", 0, 8, 1.6);
    rack.add(l);
    return l;
  });
  let clock = 99;
  let on = 0;
  const word = new Word("Predictive Sales", ["Predictive", "Sales"], 15.8, 4.6, 0, letterMaterials("#fff4e2", "#d8481a", { rough: 0.36, coat: 0.7 }));
  scene.add(word.group);
  const focus = new Vector3(0, 5.2, -4.6);

  return {
    scene, word, focus, radius: 6, bloom: 0.2, exposure: 0.98,
    rig: { r: 15, h: 2.5, look: 3.35 },
    narrowRig: { r: 17, h: 3, look: 3.2 },
    fit(h, _vw, narrow) {
      rack.position.y = 0;
      rack.position.z = narrow ? -6.5 : -4.6;
      rack.scale.setScalar(narrow ? 1.28 : 1);
      focus.set(0, narrow ? h + 1 : 5.2, -4.6);
    },
    act() {
      clock = 0;
      on = 1;
      // Keep them above the title, and well apart
      const cols = [4 + Math.floor(Math.random() * 3), 8 + Math.floor(Math.random() * 4), 13 + Math.floor(Math.random() * 3)];
      picks = cols.map((c, i) => (2 + ((i + Math.floor(Math.random() * 2)) % 2)) * COLS + c);
      return "Three in a hundred come back. The model has to rank them first.";
    },
    update({ t, dt, v, px }) {
      clock += dt;
      dust.mat.uniforms.uPx.value = px;
      if (clock > 9) on = Math.max(0.35, on - dt * 0.5);
      const show = clock > 90 ? 0.4 : on;
      for (let i = 0; i < N; i++) {
        const s = spots[i];
        const k = picks.indexOf(i);
        // A sweep down the shelves, then only three stay lit
        const sweep = Math.exp(-Math.pow((clock * 26 - (i % COLS) * 1.1 - Math.floor(i / COLS) * 2) / 3, 2));
        const want = k >= 0 ? show * smooth(0.9, 1.5, clock) + (clock > 90 ? 0 : 0) : clock < 9 ? -0.75 * smooth(0.9, 1.5, clock) : 0;
        heat[i] += (Math.max(want, want < 0 ? want : 0) + sweep * 0.5 - heat[i]) * (1 - Math.exp(-dt * 8));
        const pull = k >= 0 ? smooth(1.2, 2.1, clock) * (1 - smooth(8.4, 9.4, clock)) : 0;
        o.position.set(s.at.x, s.at.y + pull * (0.12 + Math.sin(t * 1.7 + k * 2) * 0.07), s.at.z + pull * 2);
        o.rotation.set(pull * 0.12, s.ry + pull * Math.sin(t * 0.8 + k) * 0.4, 0);
        o.scale.copy(s.size).multiplyScalar(mix(1, 1.16, pull) * (0.6 + 0.4 * smooth(0, 0.7, v)));
        o.updateMatrix();
        boxes.setMatrixAt(i, o.matrix);
        if (k >= 0) {
          lamps[k].position.set(s.at.x, s.at.y, s.at.z + 1.4 + pull * 2);
          lamps[k].intensity = Math.max(0, heat[i]) * 26;
        }
      }
      boxes.instanceMatrix.needsUpdate = true;
      heatAttr.needsUpdate = true;
    },
  };
}
