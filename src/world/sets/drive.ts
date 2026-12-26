import {
  CircleGeometry, Color, CylinderGeometry, DynamicDrawUsage, ExtrudeGeometry, FogExp2, Group, HemisphereLight, InstancedBufferAttribute,
  InstancedMesh, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, RingGeometry, Scene, Shape, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { gloss, letterMaterials, shadows, studio, sun, type Kit, type WorldSet } from "../kit";
import { Word } from "../letters";
import { rng, smooth } from "../noise";

const FILES = ["#ff4a1f", "#ffc21a", "#12a877", "#1f7bff", "#ff7fae", "#7d4bff", "#10bcd4", "#ff8f2e"];
const SAY = [
  "Contiguous: every file sits in one run. Fast to read, hard to grow.",
  "Linked: a file's blocks can be anywhere, each pointing to the next.",
  "Indexed: one tall block per file lists where the rest are.",
];

/** SaveSpace: standing inside an open hard drive. Every coloured block on the platter belongs to a file. */
export function makeDrive(kit: Kit): WorldSet {
  const scene = new Scene();
  scene.fog = new FogExp2("#28425c", 0.0075);
  scene.environment = studio(kit.renderer, "#4d7ba3", "#0d1a28", [
    { at: [0, 15, -7], size: [22, 7], color: "#ffffff", power: 5.5 },
    { at: [-16, 6, 3], size: [5, 14], color: "#ffffff", power: 5 },
    { at: [16, 7, 2], size: [5, 14], color: "#cfe8ff", power: 5 },
    { at: [3, 5, 17], size: [12, 5], color: "#ffd9b8", power: 2.2 },
  ]);
  scene.background = scene.environment;
  scene.backgroundBlurriness = 0.32;
  scene.backgroundIntensity = 0.55;
  scene.environmentIntensity = 0.9;
  scene.add(new HemisphereLight("#e9f5ff", "#4a5c70", 0.4), sun("#fff6e6", 3.0, [-12, 19, 9], [0, 1, -6], 19, kit.small ? 1024 : 2048));

  // Platter: a mirror you stand on
  const CX = 0;
  const CZ = -13.6;
  const RAD = 24;
  const platter = new Mesh(new CircleGeometry(RAD, 160), new MeshStandardMaterial({ color: "#5d7b96", metalness: 0.9, roughness: 0.14 }));
  platter.rotation.x = -Math.PI / 2;
  platter.position.set(CX, 0, CZ);
  platter.receiveShadow = true;
  scene.add(platter);
  gloss(platter, { res: kit.small ? 512 : 1024, strength: 0.95, blur: 0.9, bump: 0.004, fresnel: 0.42, tint: "#e4eff8" });
  const chrome = new MeshPhysicalMaterial({ color: "#d5dfe8", metalness: 1, roughness: 0.2 });
  const cast = new MeshStandardMaterial({ color: "#41566b", metalness: 0.85, roughness: 0.46 });
  const edge = new Mesh(new CylinderGeometry(RAD, RAD, 0.35, 160, 1, true), chrome);
  edge.position.set(CX, -0.176, CZ);
  const lower = new Mesh(new CylinderGeometry(RAD, RAD, 0.35, 160), chrome);
  lower.position.set(CX, -2.6, CZ);
  const bed = new Mesh(new PlaneGeometry(120, 90), cast);
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(0, -4.6, -14);
  scene.add(edge, lower, bed);
  // Track lines, very faint
  const tracks = new Mesh(mergeGeometries([4.6, 12.6, 13.1, 23.0, 23.5].map((r) => new RingGeometry(r, r + 0.035, 160))), new MeshStandardMaterial({ color: "#3f5568", metalness: 0.6, roughness: 0.5 }));
  tracks.rotation.x = -Math.PI / 2;
  tracks.position.set(CX, 0.012, CZ);
  scene.add(tracks);

  // Casing walls
  const wall = new Shape();
  const W = 26;
  const D = 25;
  const c = 7;
  const round = (s: Shape, w: number, d: number, k: number) => {
    s.moveTo(-w + k, -d);
    s.lineTo(w - k, -d);
    s.quadraticCurveTo(w, -d, w, -d + k);
    s.lineTo(w, d - k);
    s.quadraticCurveTo(w, d, w - k, d);
    s.lineTo(-w + k, d);
    s.quadraticCurveTo(-w, d, -w, d - k);
    s.lineTo(-w, -d + k);
    s.quadraticCurveTo(-w, -d, -w + k, -d);
  };
  round(wall, W + 3, D + 3, c + 2);
  const inner = new Shape();
  round(inner, W, D, c);
  wall.holes.push(inner);
  const shell = new Mesh(new ExtrudeGeometry(wall, { depth: 8.4, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 3, curveSegments: 18 }), cast);
  shell.rotation.x = -Math.PI / 2;
  shell.position.set(0, -4.6, -10);
  scene.add(shell);
  const screws: CylinderGeometry[] = [];
  for (const [x, z] of [[-27.4, -30], [27.4, -30], [0, -36.6], [-14, -36.6], [14, -36.6]]) screws.push(new CylinderGeometry(0.75, 0.75, 0.4, 6).translate(x, 4.2, z), new CylinderGeometry(1.1, 1.1, 0.16, 32).translate(x, 4.12, z));
  scene.add(shadows(new Mesh(mergeGeometries(screws), chrome)));

  // Spindle
  const spin = new Group();
  spin.position.set(CX, 0, CZ);
  scene.add(spin);
  const cap: CylinderGeometry[] = [
    new CylinderGeometry(3.4, 3.5, 0.5, 80).translate(0, 0.25, 0), new CylinderGeometry(2.7, 2.9, 0.5, 80).translate(0, 0.72, 0), new CylinderGeometry(1.0, 1.1, 0.3, 60).translate(0, 1.1, 0),
  ];
  const bolts: CylinderGeometry[] = [];
  for (let i = 0; i < 6; i++) bolts.push(new CylinderGeometry(0.27, 0.27, 0.22, 24).translate(Math.cos((i / 6) * 6.283) * 1.9, 1.05, Math.sin((i / 6) * 6.283) * 1.9));
  spin.add(new Mesh(mergeGeometries(cap), chrome), new Mesh(mergeGeometries(bolts), new MeshStandardMaterial({ color: "#26323d", metalness: 0.9, roughness: 0.3 })));

  // Blocks
  const RINGS = 9;
  const R0 = 5.4;
  const DR = 0.74;
  const slots: { r: number; a: number; w: number; ring: number }[] = [];
  for (let j = 0; j < RINGS; j++) {
    const rad = R0 + j * DR;
    const n = Math.round((Math.PI * 2 * rad) / 0.86);
    for (let i = 0; i < n; i++) slots.push({ r: rad, a: (i / n) * Math.PI * 2, w: (Math.PI * 2 * rad) / n, ring: j });
  }
  const N = slots.length;
  const mesh = new InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.09), new MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }), N);
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  spin.add(mesh);

  // Actuator arm
  const arm = new Group();
  const blade = new Shape();
  blade.moveTo(0, -1.5);
  blade.lineTo(-3, -1.25);
  blade.lineTo(-10.6, -0.3);
  blade.lineTo(-10.6, 0.3);
  blade.lineTo(-3, 1.25);
  blade.lineTo(0, 1.5);
  for (const [x, r] of [[-3.1, 0.55], [-5, 0.38]]) {
    const h = new Shape();
    h.absarc(x, 0, r, 0, Math.PI * 2);
    blade.holes.push(h);
  }
  const bladeGeo = new ExtrudeGeometry(blade, { depth: 0.28, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  bladeGeo.rotateX(-Math.PI / 2);
  const armMesh = new Mesh(bladeGeo, chrome);
  armMesh.position.y = 2.3;
  const hinge = new Mesh(mergeGeometries([new CylinderGeometry(1.75, 1.9, 5.4, 64).translate(0, 0.6, 0), new CylinderGeometry(1.0, 1.0, 0.5, 48).translate(0, 3.5, 0)]), cast);
  const headBlock = new Mesh(new RoundedBoxGeometry(0.8, 0.4, 0.75, 2, 0.06), new MeshStandardMaterial({ color: "#1d252d", roughness: 0.35, metalness: 0.4, emissive: "#ff5a1f", emissiveIntensity: 0.6 }));
  headBlock.position.set(-10.7, 2.1, 0);
  arm.add(armMesh, hinge, headBlock);
  arm.position.set(15.6, 0, -15);
  shadows(arm);
  scene.add(arm);
  const coil = new Mesh(new RoundedBoxGeometry(6.5, 1.4, 6, 4, 0.5), new MeshStandardMaterial({ color: "#b7673a", metalness: 0.95, roughness: 0.34 }));
  coil.position.set(21, 1.4, -20);
  coil.rotation.y = 0.6;
  scene.add(shadows(coil));

  // Which file owns which block
  const free = new Color("#8ea9bf");
  const palette = FILES.map((h) => new Color(h));
  const owner = new Int8Array(N).fill(-1);
  const index = new Uint8Array(N);
  const cur = new Float32Array(N * 3);
  const lift = new Float32Array(N);
  const delay = new Float32Array(N);
  const o = new Object3D();
  let strategy = 0;
  let round_ = 0;
  const allocate = () => {
    const r = rng(100 + strategy * 7 + round_++);
    owner.fill(-1);
    index.fill(0);
    const sizes = palette.map(() => Math.floor(N * (0.055 + r() * 0.045)));
    if (strategy === 0) {
      let at = 0;
      sizes.forEach((n, f) => {
        at += Math.floor(r() * 9);
        for (let i = 0; i < n && at < N; i++) owner[at++] = f;
      });
    } else if (strategy === 1) {
      const order = Array.from({ length: N }, (_, i) => i);
      for (let i = N - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      let at = 0;
      sizes.forEach((n, f) => {
        for (let i = 0; i < n; i++) owner[order[at++]] = f;
      });
    } else {
      sizes.forEach((n, f) => {
        let left = n;
        let at = Math.floor(r() * N);
        while (owner[at] !== -1) at = (at + 1) % N;
        owner[at] = f;
        index[at] = 1;
        while (left > 0) {
          at = Math.floor(r() * N);
          for (let i = 0, run = 3 + Math.floor(r() * 6); i < run && left > 0; i++) {
            const s = (at + i) % N;
            if (owner[s] === -1) {
              owner[s] = f;
              left--;
            }
          }
        }
      });
    }
    for (let i = 0; i < N; i++) delay[i] = (slots[i].a / 6.28) * 0.9 + slots[i].ring * 0.05;
  };
  allocate();
  for (let i = 0; i < N; i++) {
    const k = owner[i] < 0 ? free : palette[owner[i]];
    cur.set([k.r, k.g, k.b], i * 3);
    lift[i] = owner[i] < 0 ? 0 : 1;
    delay[i] = 0;
  }

  const word = new Word("SaveSpace", ["Save", "Space"], 15.2, 4.6, 0, letterMaterials("#ffffff", "#ff4316", { rough: 0.26, coat: 1 }));
  scene.add(word.group);
  const focus = new Vector3(0, 1.8, CZ + 1);
  let busy = 9;

  return {
    scene, word, focus, radius: 9, bloom: 0.12, exposure: 0.95,
    rig: { r: 15, h: 6.6, look: 2.0 },
    narrowRig: { r: 18, h: 8.6, look: 2.2 },
    fit(_h, _vw, narrow) {
      focus.set(0, narrow ? 3 : 0.8, CZ + 1);
    },
    act() {
      strategy = (strategy + 1) % 3;
      allocate();
      busy = 0;
      return SAY[strategy];
    },
    update({ t, dt, v }) {
      busy += dt;
      spin.rotation.y = t * 0.1;
      const seek = busy < 2 ? Math.sin(busy * 9) * 0.16 * smooth(2, 0.8, busy) : 0;
      arm.rotation.y = -0.34 + Math.sin(t * 0.55) * 0.13 + Math.sin(t * 1.9) * 0.03 + seek;
      const arr = mesh.instanceColor!.array as Float32Array;
      const k = 1 - Math.exp(-dt * 8);
      for (let i = 0; i < N; i++) {
        const s = slots[i];
        let pop = 0;
        if (delay[i] > 0) delay[i] -= dt;
        else {
          const c = owner[i] < 0 ? free : palette[owner[i]];
          cur[i * 3] += (c.r - cur[i * 3]) * k;
          cur[i * 3 + 1] += (c.g - cur[i * 3 + 1]) * k;
          cur[i * 3 + 2] += (c.b - cur[i * 3 + 2]) * k;
          const want = owner[i] < 0 ? 0 : index[i] ? 4.2 : 1;
          lift[i] += (want - lift[i]) * k * 0.7;
          pop = Math.abs(want - lift[i]);
        }
        arr.set(cur.subarray(i * 3, i * 3 + 3), i * 3);
        const h = (0.1 + lift[i] * 0.52 + pop * 0.3) * (0.05 + 0.95 * smooth(0.1 + (s.ring / RINGS) * 0.3, 0.9, v));
        o.position.set(Math.cos(s.a) * s.r, h / 2 + 0.01, -Math.sin(s.a) * s.r);
        o.rotation.y = s.a;
        o.scale.set(DR * 0.86, h, s.w * 0.88);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    },
  };
}
