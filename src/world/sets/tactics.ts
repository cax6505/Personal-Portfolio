import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, FogExp2, Group, HemisphereLight, InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, SpotLight, TorusGeometry,
  TubeGeometry, Vector2, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { U } from "../glsl";
import { beam, canvas, letterMaterials, screen, shadows, studio, type Kit, type WorldSet } from "../kit";
import { Word } from "../letters";
import { clamp, rng, smooth } from "../noise";

/** Pitch coordinates follow StatsBomb: 120 long, 80 wide. Each move is an illustration, like the sample mode in the app. */
interface Move {
  say: string;
  /** Who touches the ball, in order: index into the lime team. */
  pass: number[];
  home: [number, number][];
  away: [number, number][];
}
const HOME: [number, number][] = [[6, 40], [24, 14], [22, 32], [22, 50], [26, 68], [44, 28], [42, 54], [58, 40], [70, 14], [74, 66], [78, 40]];
const AWAY: [number, number][] = [[114, 40], [96, 14], [98, 32], [98, 50], [94, 68], [80, 24], [82, 54], [70, 34], [62, 58], [54, 24], [50, 46]];
const shift = (base: [number, number][], d: Record<number, [number, number]>) => base.map((p, i) => d[i] ?? p);
const MOVES: Move[] = [
  {
    say: "“Find counter-attack sequences” becomes the filter phase: counter-attack.",
    pass: [6, 7, 9, 10],
    home: shift(HOME, { 6: [40, 56], 7: [62, 44], 8: [84, 18], 9: [92, 62], 10: [104, 44] }),
    away: shift(AWAY, { 1: [84, 18], 2: [92, 34], 3: [94, 54], 5: [60, 26], 6: [58, 52], 7: [46, 36] }),
  },
  {
    say: "“Find build-up sequences” becomes the filter phase: build-up.",
    pass: [0, 2, 5, 3, 4],
    home: shift(HOME, { 2: [18, 26], 3: [18, 54], 4: [38, 72], 5: [34, 36], 7: [52, 42] }),
    away: shift(AWAY, { 9: [40, 24], 10: [38, 50], 7: [52, 32], 8: [50, 58] }),
  },
  {
    say: "“Find zone-entry sequences” becomes the filter phase: zone-entry.",
    pass: [5, 8, 10, 7],
    home: shift(HOME, { 5: [62, 26], 7: [90, 48], 8: [88, 12], 10: [98, 30], 9: [90, 68] }),
    away: shift(AWAY, { 1: [102, 18], 2: [106, 34], 3: [106, 48], 5: [92, 28], 6: [90, 52] }),
  },
];

/** HalfSpace: an analyst's table after dark. Ask for a move and the pieces play it. */
export function makeTactics(kit: Kit): WorldSet {
  const scene = new Scene();
  scene.background = new Color("#0c1512");
  scene.fog = new FogExp2("#0c1613", 0.012);
  scene.environment = studio(kit.renderer, "#24302b", "#0b0805", [
    { at: [0, 13, -5], size: [9, 5], color: "#ffe0ae", power: 14 },
    { at: [-16, 6, 6], size: [5, 9], color: "#cfff5a", power: 1.6 },
    { at: [16, 5, 3], size: [5, 8], color: "#7fc8ff", power: 2.6 },
  ]);
  scene.environmentIntensity = 0.45;
  scene.add(new HemisphereLight("#bfe0d6", "#2c1a0c", 0.5));
  const lamp = new SpotLight("#ffe3b8", 1450, 60, 0.74, 0.6, 1.9);
  lamp.position.set(-3, 17.5, 3);
  lamp.target.position.set(0, 3, -5.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(kit.small ? 1024 : 2048);
  lamp.shadow.camera.near = 4;
  lamp.shadow.camera.far = 34;
  lamp.shadow.bias = -0.0005;
  lamp.shadow.normalBias = 0.03;
  lamp.shadow.radius = 6;
  const fill = new SpotLight("#eef4ff", 640, 50, 0.6, 0.9, 1.9);
  fill.position.set(-9, 8, 17);
  fill.target.position.set(0, 1, 0);
  scene.add(lamp, lamp.target, fill, fill.target);

  // Table
  const rep: [number, number] = [4, 3];
  const wood = new MeshPhysicalMaterial({
    map: kit.tex("/tex/wood_table_diff.webp", { repeat: rep, color: true }), normalMap: kit.tex("/tex/wood_table_nor_gl.webp", { repeat: rep }), roughnessMap: kit.tex("/tex/wood_table_rough.webp", { repeat: rep }),
    color: "#e0a878", roughness: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.35,
  });
  const table = new Mesh(new PlaneGeometry(46, 34), wood);
  table.rotation.x = -Math.PI / 2;
  table.position.z = -4;
  table.receiveShadow = true;
  scene.add(table);

  // Pitch: 120 x 80 yards of printed felt in a tray
  const PW = 19.2;
  const PD = 12.8;
  const PZ = -6.6;
  const TILT = 0.66; // propped up like a drawing board
  const felt = canvas(1920, 1280, (c) => {
    c.fillStyle = "#1f6b45";
    c.fillRect(0, 0, 1920, 1280);
    for (let i = 0; i < 12; i += 2) {
      c.fillStyle = "rgba(255,255,255,.055)";
      c.fillRect(i * 160, 0, 160, 1280);
    }
    const r = rng(2);
    for (let i = 0; i < 26000; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "210,255,190"},${r() * 0.09})`;
      c.fillRect(r() * 1920, r() * 1280, 1 + r() * 2, 1 + r() * 5);
    }
    c.setTransform(16, 0, 0, 16, 0, 0);
    c.strokeStyle = c.fillStyle = "#eef6df";
    c.lineWidth = 0.42;
    c.strokeRect(1, 1, 118, 78);
    c.beginPath();
    c.moveTo(60, 1);
    c.lineTo(60, 79);
    c.moveTo(70, 40);
    c.arc(60, 40, 10, 0, 7);
    c.stroke();
    for (const s of [0, 1]) {
      const X = (x: number) => (s ? 120 - x : x);
      c.strokeRect(Math.min(X(1), X(18)), 18, 17, 44);
      c.strokeRect(Math.min(X(1), X(6)), 30, 5, 20);
      c.beginPath();
      c.arc(X(12), 40, 0.5, 0, 7);
      c.fill();
      c.beginPath();
      if (s) c.arc(X(12), 40, 10, Math.PI - 0.93, Math.PI + 0.93);
      else c.arc(X(12), 40, 10, -0.93, 0.93);
      c.stroke();
    }
    c.beginPath();
    c.arc(60, 40, 0.6, 0, 7);
    c.fill();
    // The half-spaces, the channels the project is named after
    c.fillStyle = "rgba(207,255,60,.1)";
    c.fillRect(1, 18, 118, 12);
    c.fillRect(1, 50, 118, 12);
  });
  const board = new Group();
  board.position.set(0, 4.3, PZ);
  board.rotation.x = TILT;
  const top = new Mesh(new PlaneGeometry(PW, PD), new MeshStandardMaterial({ map: felt, roughness: 1 }));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.36;
  const rim = new MeshPhysicalMaterial({ color: "#17130f", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
  const rails = [[0, PD / 2 + 0.2, PW + 0.8, 0.4], [0, -PD / 2 - 0.2, PW + 0.8, 0.4], [PW / 2 + 0.2, 0, 0.4, PD], [-PW / 2 - 0.2, 0, 0.4, PD]].map(([x, z, w, d]) => {
    const m = new Mesh(new RoundedBoxGeometry(w, 0.52, d, 2, 0.06), rim);
    m.position.set(x, 0.26, z);
    return m;
  });
  board.add(top, ...rails);
  // Goals
  const post = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.35 });
  for (const s of [-1, 1]) {
    const g = new Group();
    g.add(
      new Mesh(new CylinderGeometry(0.035, 0.035, 0.75, 8).translate(0, 0.375, -0.72), post),
      new Mesh(new CylinderGeometry(0.035, 0.035, 0.75, 8).translate(0, 0.375, 0.72), post),
      new Mesh(new CylinderGeometry(0.035, 0.035, 1.44, 8).rotateX(Math.PI / 2).translate(0, 0.75, 0), post),
    );
    g.position.set((s * PW * 59) / 120, 0.36, 0);
    board.add(g);
  }
  const legs = new Mesh(new BoxGeometry(PW * 0.7, 6.6, 0.35).rotateX(-0.25).translate(0, 3.4, PZ - 3.6), rim);
  legs.castShadow = true;
  scene.add(shadows(board), legs);

  // Turned pieces, eleven a side
  const line = [[0, 0], [0.36, 0], [0.37, 0.06], [0.33, 0.12], [0.2, 0.18], [0.13, 0.34], [0.115, 0.56], [0.17, 0.62], [0.17, 0.66], [0.1, 0.7]].map(([x, y]) => new Vector2(x, y));
  for (let i = 0; i <= 12; i++) {
    const a = -1.05 + (i / 12) * (Math.PI / 2 + 1.05);
    line.push(new Vector2(Math.cos(a) * 0.205, 0.88 + Math.sin(a) * 0.205));
  }
  const pawn = new LatheGeometry(line, 32);
  const lacquer = (c: string) => new MeshPhysicalMaterial({ color: c, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const teams = [new InstancedMesh(pawn, lacquer("#c8ff2e"), 11), new InstancedMesh(pawn, lacquer("#4db8ff"), 11)];
  teams.forEach((m) => {
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    board.add(m);
  });
  const ball = new Mesh(new SphereGeometry(0.15, 24, 16), new MeshStandardMaterial({ color: "#ffffff", roughness: 0.3, emissive: "#ffffff", emissiveIntensity: 0.25 }));
  ball.castShadow = true;
  board.add(ball);
  const ringMat = new MeshBasicMaterial({ color: new Color("#d8ff3e").multiplyScalar(2.2), transparent: true });
  const ring = new Mesh(new TorusGeometry(0.5, 0.03, 8, 48).rotateX(Math.PI / 2), ringMat);
  board.add(ring);

  const place = ([x, y]: [number, number], out: Vector3, h = 0.36) => out.set((x / 120 - 0.5) * PW, h, (y / 80 - 0.5) * PD);
  const arcs = Array.from({ length: 4 }, () => {
    const uniforms = { uD: { value: 0 }, uO: { value: 0 }, uTime: U.uTime };
    const m = new Mesh(undefined as unknown as TubeGeometry, new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uD,uO,uTime; void main(){ if(vUv.x>uD) discard; float h=smoothstep(uD-.12,uD,vUv.x); gl_FragColor=vec4(vec3(.78,1.,.16)*(1.1+h*2.2),uO*(.55+.45*step(.35,fract(vUv.x*12.-uTime)))); }`,
    }));
    m.visible = false;
    m.renderOrder = 5;
    board.add(m);
    return { m, uniforms };
  });

  // The lamp itself, and the screens at the back of the room
  const shade = new Mesh(new CylinderGeometry(0.5, 2.3, 1.5, 48, 1, true), new MeshPhysicalMaterial({ color: "#133326", roughness: 0.25, metalness: 0.2, clearcoat: 1, side: 2 }));
  const bulb = new Mesh(new SphereGeometry(0.55, 20, 14), new MeshBasicMaterial({ color: new Color(4.5, 3.6, 2.4) }));
  const hang = new Group();
  hang.add(shade, bulb, new Mesh(new CylinderGeometry(0.03, 0.03, 8, 6).translate(0, 4.6, 0), rim));
  bulb.position.y = -0.35;
  hang.position.set(0, 12.6, -12);
  scene.add(hang);
  const wash = new SpotLight("#b9ffd9", 900, 60, 1.0, 1, 1.7);
  wash.position.set(0, 1, -14);
  wash.target.position.set(0, 12, -30);
  scene.add(wash, wash.target);
  const glow = beam(new Vector3(0, 12, -12), new Vector3(0, 0, -10), 1.8, 11, "#ffd9a0", 0.12);
  scene.add(glow.mesh);
  const shot = kit.tex("/work/halfspace.webp", { color: true });
  const wall = new Mesh(new PlaneGeometry(90, 34), new MeshStandardMaterial({ map: kit.tex("/tex/concrete_wall_diff.webp", { repeat: [7, 3], color: true }), color: "#6f8a7d", roughness: 1 }));
  wall.position.set(0, 12, -30);
  scene.add(wall);
  for (const [x, w] of [[-17.6, 12.6], [17.6, 12.6]] as const) {
    const g = new Group();
    g.add(new Mesh(new BoxGeometry(w + 0.4, w * 0.625 + 0.4, 0.4), rim));
    const s = screen(shot, w, w * 0.625, 1.15);
    s.position.z = 0.22;
    g.add(s);
    g.position.set(x, 8.2, -24);
    g.rotation.y = -x * 0.022;
    scene.add(g);
  }

  const from = { home: HOME.map((p) => [...p] as [number, number]), away: AWAY.map((p) => [...p] as [number, number]) };
  const now = { home: HOME.map((p) => [...p] as [number, number]), away: AWAY.map((p) => [...p] as [number, number]) };
  let move = -1;
  let clock = 99;
  const o = new Object3D();
  const a = new Vector3();
  const b = new Vector3();
  const word = new Word("HalfSpace", ["Half", "Space"], 14.6, 4.6, 0, letterMaterials("#d3ff35", "#2f6d1c", { rough: 0.28, coat: 1 }));
  scene.add(word.group);
  const focus = new Vector3(0, 2.4, PZ);
  const begin = (i: number) => {
    move = i;
    clock = 0;
    now.home.forEach((p, k) => (from.home[k] = [...p]));
    now.away.forEach((p, k) => (from.away[k] = [...p]));
    const m = MOVES[i];
    arcs.forEach((arc, k) => {
      arc.m.visible = k < m.pass.length - 1;
      if (!arc.m.visible) return;
      place(m.home[m.pass[k]], a, 0.6);
      place(m.home[m.pass[k + 1]], b, 0.6);
      const mid = a.clone().add(b).multiplyScalar(0.5).setY(0.7 + a.distanceTo(b) * 0.24);
      arc.m.geometry?.dispose();
      arc.m.geometry = new TubeGeometry(new CatmullRomCurve3([a.clone(), mid, b.clone()]), 48, 0.045, 8);
    });
  };
  begin(0);
  clock = 8;

  return {
    scene, word, focus, radius: 6.5, bloom: 0.26, exposure: 1.08,
    rig: { r: 15, h: 3.5, look: 3.3 },
    narrowRig: { r: 17.5, h: 4.4, look: 3.4 },
    narrowLift: 0.135,
    fit(_h, _vw, narrow) {
      const k = narrow ? 0.56 : 0.98;
      board.scale.setScalar(k);
      board.position.y = narrow ? 8.4 : 4.4;
      legs.visible = !narrow;
      focus.set(0, narrow ? 7 : 4.4, PZ);
    },
    act() {
      begin((move + 1) % MOVES.length);
      return MOVES[move].say;
    },
    update({ t, dt, v }) {
      clock += dt;
      const m = MOVES[move];
      const e = smooth(0, 1.6, clock);
      (["home", "away"] as const).forEach((side, s) => {
        now[side].forEach((p, i) => {
          p[0] = from[side][i][0] + (m[side][i][0] - from[side][i][0]) * e;
          p[1] = from[side][i][1] + (m[side][i][1] - from[side][i][1]) * e;
          place(p, a);
          const hop = Math.abs(Math.sin(e * Math.PI * 3)) * (e < 1 ? 0.1 : 0) * Math.min(1, Math.hypot(m[side][i][0] - from[side][i][0], m[side][i][1] - from[side][i][1]) / 6);
          o.position.set(a.x, a.y + hop, a.z);
          o.rotation.set(0, i, 0);
          o.updateMatrix();
          teams[s].setMatrixAt(i, o.matrix);
        });
        teams[s].instanceMatrix.needsUpdate = true;
      });
      // One pass after another once the shape is set, then hold and play it again
      const legs = m.pass.length - 1;
      const u = Math.max(0, clock - 1.7) * 0.95;
      const loop = legs + 2.4;
      const q = u % loop;
      const leg = Math.min(legs - 1, Math.floor(q));
      const f = clamp(q - leg);
      const k = smooth(0, 0.8, f);
      place(m.home[m.pass[leg]], a, 0.5);
      place(m.home[m.pass[leg + 1]], b, 0.5);
      ball.position.lerpVectors(a, b, k);
      ball.position.y = 0.52 + Math.sin(k * Math.PI) * a.distanceTo(b) * 0.22;
      ball.position.z += 0.34;
      arcs.forEach((arc, i) => {
        arc.uniforms.uD.value = i < leg ? 1 : i === leg ? k : 0;
        arc.uniforms.uO.value = v * (1 - smooth(loop - 0.5, loop, q)) * (clock > 1.6 ? 1 : 0);
      });
      place(now.home[m.pass[f > 0.8 || q > legs ? leg + 1 : leg]], ring.position, 0.4);
      ring.scale.setScalar(1 + Math.sin(t * 5) * 0.06);
      ringMat.opacity = v;
      hang.rotation.z = Math.sin(t * 0.6) * 0.012;
    },
  };
}
