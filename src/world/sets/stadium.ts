import {
  BoxGeometry, BufferAttribute, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, FogExp2, Group, HemisphereLight, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D,
  OctahedronGeometry, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { U } from "../glsl";
import { beam, canvas, glowPoints, letterMaterials, screen, shadows, studio, sun, type Kit, type WorldSet } from "../kit";
import { Word } from "../letters";
import { clamp, mix, rng, smooth } from "../noise";

const TEAMS = ["#ffd23e", "#2f8cff", "#ff4d3a", "#8d5bff", "#ff8a2a", "#22c9b0", "#ff4f8b", "#6fd13f", "#fff0c4", "#46b8ff"];
const CZ = -14; // centre of the ground
const R = 46;

/** DraftForge: a floodlit cricket ground. Ten managers in the stands bid on one ball. */
export function makeStadium(kit: Kit): WorldSet {
  const scene = new Scene();
  scene.background = new Color("#070b18");
  scene.fog = new FogExp2("#0d1530", 0.005);
  const lamps = [[-40, 33, -46], [40, 33, -46], [-21, 35, -66], [21, 35, -66]] as const;
  scene.environment = studio(kit.renderer, "#2a3a63", "#1d3320", [
    { at: [-14, 12, -12], size: [9, 6], color: "#fff4dc", power: 16 },
    { at: [14, 12, -12], size: [9, 6], color: "#fff4dc", power: 16 },
    { at: [-12, 12, 13], size: [8, 5], color: "#fff4dc", power: 12 },
    { at: [13, 11, 12], size: [8, 5], color: "#fff4dc", power: 12 },
  ]);
  scene.environmentIntensity = 0.32;
  const map = kit.small ? 1024 : 2048;
  scene.add(
    new HemisphereLight("#8ea6e0", "#2c4a22", 0.22),
    sun("#fff1d8", 1.9, [-19, 16, 17], [0, 1, -2], 15, map),
    sun("#fff1d8", 1.0, [22, 15, 12], [0, 1, -2], 15, kit.small ? 0 : 1024),
    sun("#e6ecff", 3.0, [15, 17, -24], [0, 1, 0], 15, kit.small ? 0 : 1024),
  );

  // Outfield: mown in stripes
  const grassMap = kit.tex("/tex/grass_ground_diff.webp", { repeat: [44, 44], color: true });
  const grass = new MeshLambertMaterial({ map: grassMap, color: "#8fe046" });
  grass.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vG;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvG=vec2(position.x,-position.y);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vG;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        { float a=sin(vG.x*.98)*7.; float b=smoothstep(-.6,.6,a); vec2 q=vG-vec2(0.,${CZ}.); float r=length(q*vec2(1.,1.02));
          diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(.42,1.25,.2),diffuseColor.rgb,.2);
          diffuseColor.rgb*=mix(.66,1.12,b);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85),smoothstep(.16,.08,abs(r-39.))); }`);
  };
  const field = new Mesh(new PlaneGeometry(130, 130), grass);
  field.rotation.x = -Math.PI / 2;
  field.receiveShadow = true;
  scene.add(field);

  // The pitch
  const clay = canvas(512, 1024, (c) => {
    c.fillStyle = "#a98a5e";
    c.fillRect(0, 0, 512, 1024);
    const r = rng(4);
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "90,62,34" : "235,214,176"},${r() * 0.13})`;
      c.fillRect(r() * 512, r() * 1024, 1 + r() * 5, 1 + r() * 26);
    }
    // Footmarks at the bowling end
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(74,50,28,${r() * 0.1})`;
      c.beginPath();
      c.ellipse(256 + (r() - 0.5) * 210, 330 + (r() - 0.5) * 190, 6 + r() * 22, 4 + r() * 10, r() * 3, 0, 7);
      c.fill();
    }
  });
  const strip = new Mesh(new PlaneGeometry(6.4, 34), new MeshStandardMaterial({ map: clay, roughness: 0.9 }));
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(0, 0.012, -6);
  strip.receiveShadow = true;
  const white = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 });
  const lines = [[0, -2.9, 6.2, 0.11], [0, -5.1, 5.2, 0.11], [0, 4.6, 6.2, 0.11]].map(([x, z, w, d]) => {
    const m = new Mesh(new PlaneGeometry(w, d), white);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.02, z);
    m.receiveShadow = true;
    return m;
  });
  scene.add(strip, ...lines);

  // Blades near the camera, where a flat texture would give itself away
  const blades = new InstancedBufferGeometry();
  blades.setAttribute("position", new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -0.6, 0.5, 0, 0.6, 0.5, 0, 0, 1, 0]), 3));
  blades.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const n = kit.small ? 14000 : 46000;
  const at = new Float32Array(n * 4);
  const r = rng(12);
  for (let i = 0; i < n; i++) {
    let x = 0;
    let z = 0;
    do {
      z = 12.6 - Math.pow(r(), 0.7) * 19;
      x = (r() - 0.5) * 2 * (3 + (15 - z) * 0.72);
    } while (Math.abs(x) < 3.25);
    at.set([x, z, 0.07 + r() * 0.13, r() * 6.28], i * 4);
  }
  blades.setAttribute("aB", new InstancedBufferAttribute(at, 4));
  blades.instanceCount = n;
  const blade = new Mesh(
    blades,
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: { uTime: U.uTime },
      vertexShader: `attribute vec4 aB; uniform float uTime; varying float vT,vS,vR; void main(){ float t=position.y; vec3 c=vec3(aB.x,0.,aB.y); float s=sin(aB.w),k=cos(aB.w);
        vec3 w=c+vec3(k,0.,s)*position.x*.011+vec3(-s,0.,k)*t*t*(.05+.03*sin(uTime*1.7+aB.x*.8+aB.w))+vec3(0.,t*aB.z,0.);
        vT=t; vS=smoothstep(-.6,.6,sin(aB.x*.98)*7.); vR=fract(aB.w*7.3); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying float vT,vS,vR; void main(){ vec3 c=mix(vec3(.012,.035,.006),mix(vec3(.10,.27,.035),vec3(.2,.38,.07),vR),vT)*mix(.62,1.15,vS); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  blade.frustumCulled = false;
  scene.add(blade);

  // Stands: two stepped tiers, a roof, and a ribbon of screens between them
  const steps = (r0: number, y0: number, rows: number, dr: number, dy: number) => {
    const p: Vector2[] = [new Vector2(r0, 0), new Vector2(r0, y0)];
    for (let i = 0; i < rows; i++) p.push(new Vector2(r0 + (i + 1) * dr, y0 + i * dy), new Vector2(r0 + (i + 1) * dr, y0 + (i + 1) * dy));
    return p;
  };
  const bowl = new Group();
  bowl.position.z = CZ;
  const arc = [Math.PI - 1.9, 3.8] as const;
  const concrete = new MeshStandardMaterial({ color: "#1f2740", roughness: 0.95, envMapIntensity: 0.4, side: DoubleSide });
  const dark = new MeshStandardMaterial({ color: "#0a0e1b", roughness: 0.8, metalness: 0.2, envMapIntensity: 0.25, side: DoubleSide });
  const LOWER = { r: R, y: 1.7, rows: 15, dr: 0.95, dy: 0.5 };
  const UPPER = { r: R + 14.6, y: 12.6, rows: 15, dr: 0.95, dy: 0.66 };
  for (const t of [LOWER, UPPER]) bowl.add(new Mesh(new LatheGeometry(steps(t.r, t.y, t.rows, t.dr, t.dy), 90, ...arc), concrete));
  bowl.add(new Mesh(new LatheGeometry([new Vector2(R + 13, 26.5), new Vector2(R + 31, 29.5), new Vector2(R + 31, 24)], 90, ...arc), dark));
  const ribs: BoxGeometry[] = [];
  for (let i = 0; i <= 36; i++) {
    const a = arc[0] + (arc[1] * i) / 36;
    const g = new BoxGeometry(0.3, 0.9, 18);
    g.translate(0, 27.2, R + 22);
    g.rotateY(a);
    ribs.push(g);
  }
  bowl.add(new Mesh(mergeGeometries(ribs), dark));

  const ribbonTex = canvas(4096, 96, (c) => {
    c.fillStyle = "#05070f";
    c.fillRect(0, 0, 4096, 96);
    c.font = `600 64px ${kit.font}`;
    c.textBaseline = "middle";
    const words = ["TEN MANAGERS", "ONE BALL", "GOING ONCE", "GOING TWICE", "SOLD", "₹2.25 CR", "DRAFTFORGE"];
    let x = 20;
    for (let i = 0; x < 3950; i++) {
      c.fillStyle = TEAMS[(i * 3) % TEAMS.length];
      const w = words[i % words.length];
      c.fillText(w, x, 52);
      x += c.measureText(w).width + 90;
    }
  });
  ribbonTex.wrapS = RepeatWrapping;
  ribbonTex.repeat.set(4, 1);
  const ribbon = new Mesh(new CylinderGeometry(R + 14.4, R + 14.4, 1.7, 90, 1, true, ...arc), new MeshBasicMaterial({ map: ribbonTex, side: DoubleSide, color: new Color(1.35, 1.35, 1.35) }));
  ribbon.scale.x = 1;
  ribbon.position.y = 11.4;
  const boardTex = ribbonTex.clone();
  boardTex.repeat.set(5, 1);
  const boards = new Mesh(new CylinderGeometry(R - 1.2, R - 1.2, 1.15, 90, 1, true, ...arc), new MeshBasicMaterial({ map: boardTex, side: DoubleSide, color: new Color(0.85, 0.85, 0.85) }));
  boards.position.y = 0.75;
  // Seen from inside, so the text has to run the other way
  for (const m of [ribbon, boards]) {
    const uv = m.geometry.getAttribute("uv") as BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  }
  bowl.add(ribbon, boards);

  // The crowd
  const person = mergeGeometries([
    new CylinderGeometry(0.2, 0.26, 0.62, 5).toNonIndexed().translate(0, 0.36, 0),
    new OctahedronGeometry(0.17, 1).translate(0, 0.86, 0),
  ].map((g) => {
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    return g;
  }));
  const head = new Float32Array(person.getAttribute("position").count);
  for (let i = 0; i < head.length; i++) head[i] = person.getAttribute("position").getY(i) > 0.68 ? 1 : 0;
  person.setAttribute("aHead", new BufferAttribute(head, 1));
  const cheer = { value: 0 };
  const fanMat = new MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.7 });
  fanMat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime;
    s.uniforms.uCheer = cheer;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aHead; uniform float uTime,uCheer; varying float vHead,vSkin;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vHead=aHead; float ph=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5); vSkin=ph;
        transformed.y+=max(0.,sin(uTime*(2.+ph*2.)+ph*40.))*(.05+uCheer*.4); transformed.x+=sin(uTime*.9+ph*30.)*.04;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vHead,vSkin;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.16,.08,.045),vec3(.45,.27,.17),vSkin),step(.5,vHead));");
  };
  const seats: [number, number, number][] = [];
  const gap = kit.small ? 1.25 : 0.82;
  for (const t of [LOWER, UPPER])
    for (let row = 0; row < t.rows; row++) {
      const rad = t.r + (row + 0.5) * t.dr;
      const count = Math.floor((rad * 2.7) / gap);
      for (let i = 0; i < count; i++) {
        const a = Math.PI - 1.35 + (2.7 * i) / count;
        if (Math.abs(((a * 11) % 1) - 0.5) > 0.465 || r() < 0.07) continue; // aisles and empty seats
        seats.push([a, rad, t.y + row * t.dy]);
      }
    }
  const crowd = new InstancedMesh(person, fanMat, seats.length);
  const o = new Object3D();
  const tint = new Color();
  seats.forEach(([a, rad, y], i) => {
    o.position.set(Math.sin(a) * rad + (r() - 0.5) * 0.45, y, Math.cos(a) * rad);
    o.position.y += (r() - 0.5) * 0.14;
    o.rotation.y = a + Math.PI;
    o.scale.setScalar(0.9 + r() * 0.25);
    o.updateMatrix();
    crowd.setMatrixAt(i, o.matrix);
    // Each block of seats leans towards one team's colour
    const block = Math.floor(((a - 1.79) / 2.7) * 10);
    if (r() < 0.62) tint.set(TEAMS[clamp(block, 0, 9)]).multiplyScalar(0.25 + r() * 0.45);
    else tint.setHSL(r(), 0.3, 0.05 + r() * 0.4);
    crowd.setColorAt(i, tint);
  });
  crowd.frustumCulled = false;
  bowl.add(crowd);
  // Phones in the stands
  const phones = glowPoints(kit.small ? 160 : 420);
  for (let i = 0; i < phones.pos.count; i++) {
    const [a, rad, y] = seats[Math.floor(r() * seats.length)];
    phones.pos.setXYZ(i, Math.sin(a) * (rad - 0.3), y + 0.9, Math.cos(a) * (rad - 0.3));
    phones.col.setXYZW(i, 1.1, 1.15, 1.3, 0.7 + r() * 0.9);
    phones.blink.setXY(i, 0.4 + r() * 2.4, r() * 6.28);
  }
  bowl.add(phones.points);
  scene.add(bowl);

  // Floodlights
  const heads = mergeGeometries(lamps.map(([x, y, z]) => {
    const g = new PlaneGeometry(9, 4.6);
    const h = new Object3D();
    h.position.set(x, y, z);
    h.lookAt(0, 0, 0);
    h.updateMatrix();
    return g.applyMatrix4(h.matrix);
  }));
  const power = { value: 1 };
  scene.add(
    new Mesh(heads, new ShaderMaterial({
      side: DoubleSide,
      uniforms: { uPower: power },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uPower; void main(){ vec2 g=vUv*vec2(10.,5.); float d=length(fract(g)-.5); float l=smoothstep(.46,.16,d); gl_FragColor=vec4(mix(vec3(.02,.025,.04),vec3(9.,8.6,7.8)*uPower,l),1.); }`,
    })),
  );
  const masts = lamps.flatMap(([x, y, z]) => [-1.2, 1.2].map((dx) => new CylinderGeometry(0.16, 0.34, y, 6).translate(x + dx, y / 2, z - 0.6)));
  scene.add(new Mesh(mergeGeometries(masts), dark));
  const glare = glowPoints(4);
  lamps.forEach(([x, y, z], i) => {
    glare.pos.setXYZ(i, x * 0.985, y, z + 0.8);
    glare.col.setXYZW(i, 0.3, 0.3, 0.29, 24);
  });
  scene.add(glare.points);
  const shafts = lamps.map(([x, y, z]) => beam(new Vector3(x, y, z), new Vector3(x * 0.1, 0, -4), 2.4, 13, "#dfe6ff", 0.1));
  shafts.forEach((s) => scene.add(s.mesh));

  // The big screen shows the real app
  const board = new Group();
  board.add(new Mesh(new BoxGeometry(23.4, 14.9, 0.8), dark));
  const shot = screen(kit.tex("/work/draftforge.webp", { color: true }), 22.4, 14, 1.25);
  shot.position.z = 0.45;
  board.add(shot);
  for (const x of [-8, 8]) board.add(new Mesh(new CylinderGeometry(0.35, 0.35, 14, 8).translate(x, -13, -0.4), dark));
  board.scale.setScalar(0.84);
  board.position.set(-22, 14.6, -50);
  board.lookAt(0, 6, 14);
  scene.add(board);

  // Three stumps, two lit bails, one ball
  const hub = new Group();
  scene.add(hub);
  const ash = new MeshPhysicalMaterial({ color: "#d9ab6a", envMapIntensity: 2, roughness: 0.36, clearcoat: 0.9, clearcoatRoughness: 0.16 });
  const STUMP = 6.1;
  const stumps: Object3D[] = [];
  for (const x of [-0.92, 0, 0.92]) {
    const s = new Mesh(mergeGeometries([
      new CylinderGeometry(0.235, 0.235, STUMP - 0.3, 28).translate(0, (STUMP - 0.3) / 2, 0),
      new CylinderGeometry(0.15, 0.235, 0.3, 28).translate(0, STUMP - 0.15, 0),
      new TorusGeometry(0.236, 0.022, 8, 28).rotateX(Math.PI / 2).translate(0, STUMP - 0.8, 0),
      new TorusGeometry(0.236, 0.022, 8, 28).rotateX(Math.PI / 2).translate(0, STUMP - 0.95, 0),
    ].map((g) => (g.index ? g.toNonIndexed() : g))), ash);
    s.position.x = x;
    hub.add(s);
    stumps.push(s);
  }
  const zing = new MeshStandardMaterial({ color: "#7a0f12", emissive: "#ff2a18", emissiveIntensity: 0.6, roughness: 0.3 });
  const bails = [-0.46, 0.46].map((x) => {
    const b = new Mesh(mergeGeometries([
      new CylinderGeometry(0.075, 0.075, 0.86, 14), new CylinderGeometry(0.115, 0.115, 0.34, 14), new SphereGeometry(0.1, 12, 8).translate(0, 0.44, 0), new SphereGeometry(0.1, 12, 8).translate(0, -0.44, 0),
    ]).rotateZ(Math.PI / 2), zing);
    b.position.set(x, STUMP + 0.07, 0);
    hub.add(b);
    return b;
  });

  const ball = new Group();
  const BR = 1.02;
  const hideTex = kit.tex("/tex/leather_red_nor_gl.webp", { repeat: [5, 3] });
  const leather = new MeshPhysicalMaterial({ color: "#a30d12", roughness: 0.36, clearcoat: 0.85, clearcoatRoughness: 0.18, normalMap: hideTex, normalScale: new Vector2(0.45, 0.45), emissive: "#ff5a1f", emissiveIntensity: 0 });
  const thread = new MeshStandardMaterial({ color: "#f6e9cf", roughness: 0.7 });
  ball.add(new Mesh(new SphereGeometry(BR, 72, 48), leather));
  ball.add(new Mesh(new TorusGeometry(BR * 0.998, 0.03, 10, 120).rotateX(Math.PI / 2), leather));
  const stitch = new InstancedMesh(new CapsuleGeometry(0.0125, 0.052, 3, 6), thread, 6 * 84);
  let k = 0;
  for (const row of [-0.15, -0.105, -0.06, 0.06, 0.105, 0.15])
    for (let i = 0; i < 84; i++) {
      const a = ((i + (Math.abs(row) > 0.1 ? 0.5 : 0)) / 84) * Math.PI * 2;
      const c = Math.sqrt(BR * BR - row * row);
      o.position.set(Math.cos(a) * c, row, Math.sin(a) * c).multiplyScalar(1.004);
      o.scale.setScalar(1);
      o.rotation.set(0, 0, 0);
      o.lookAt(o.position.clone().multiplyScalar(2));
      o.rotateZ(row > 0 ? 0.9 : -0.9);
      o.updateMatrix();
      stitch.setMatrixAt(k++, o.matrix);
    }
  ball.add(stitch);
  const home = new Vector3(3.1, 5.05, 0.8);
  hub.add(ball);
  shadows(hub);

  // Ten managers, ten shafts of light
  const bids = TEAMS.map((c, i) => {
    const a = Math.PI - 1.15 + (2.3 * i) / 9;
    const b = beam(new Vector3(Math.sin(a) * 58, 9 + (i % 2) * 7, CZ + Math.cos(a) * 58), new Vector3(), 0.35, 1.5, c, 0);
    scene.add(b.mesh);
    return b;
  });

  let clock = 99;
  let winner = 0;
  const word = new Word("DraftForge", ["Draft", "Forge"], 15.2, 4.6, 0, letterMaterials("#ffd02a", "#d2400c", { rough: 0.34, coat: 0.9 }));
  scene.add(word.group);
  const spin = new Vector3(0.3, 1, 0.15).normalize();
  const focus = new Vector3(0, 5, -4);
  const rest = bails.map((b) => b.position.clone());
  const worldBall = new Vector3();

  return {
    scene, word, focus, radius: 3.4, bloom: 0.34, exposure: 1.02,
    rig: { r: 15, h: 1.75, look: 2.75 },
    narrowRig: { r: 16, h: 1.8, look: 2.2 },
    fit(h, _vw, narrow) {
      hub.position.set(0, narrow ? h * 0.36 : 0, narrow ? -7 : -4.4);
      hub.scale.setScalar(narrow ? 1.05 : 1);
      home.set(narrow ? 1.9 : 3.1, narrow ? 7.4 : 5.05, 0.8);
      board.visible = true;
      focus.set(0.6, narrow ? 6 : 4.4, -4.4);
    },
    act() {
      if (clock < 4.6) return "The lock is held. Wait for this lot to finish.";
      clock = 0;
      winner = Math.floor(Math.random() * 10);
      return "Ten bids reach one locked row. One gets in, nine are turned away.";
    },
    update({ t, dt, v, px }) {
      clock += dt;
      const c = clock;
      power.value = smooth(0.2, 0.9, v);
      cheer.value = smooth(1.9, 2.2, c) * smooth(4.6, 3, c);
      phones.mat.uniforms.uPx.value = glare.mat.uniforms.uPx.value = px;
      phones.mat.uniforms.uGain.value = 1 + cheer.value * 2.2;
      // Wait beside the stumps, then hit them when the bid lands
      const hit = smooth(1.75, 2.0, c) * (1 - smooth(4.0, 5.0, c));
      const back = smooth(1.2, 1.7, c) * (1 - smooth(1.75, 1.95, c));
      ball.position.set(mix(home.x + back * 0.8, 0.1, hit), mix(home.y + Math.sin(t * 0.9) * 0.12 + back * 0.4, STUMP + 0.25, hit), mix(home.z + back * 1.4, 0.5, hit));
      ball.rotateOnAxis(spin, dt * (0.5 + (back + smooth(1.75, 2, c) * smooth(3, 2, c)) * 14));
      leather.emissiveIntensity = smooth(1.7, 2, c) * smooth(3.6, 2.1, c) * 0.5;
      const f = clamp((c - 1.95) / 2.4);
      const fly = c > 1.95 && c < 4.6;
      bails.forEach((b, i) => {
        const s = i ? 1 : -1;
        if (fly) {
          const u = f * 2.4;
          b.position.set(rest[i].x + s * u * 1.5, rest[i].y + u * 3.1 - u * u * 1.35, u * 1.1 * (i ? 1 : 0.5));
          b.rotation.set(u * 5, u * 3 * s, u * 6 * s);
        } else {
          b.position.lerp(rest[i], 1 - Math.exp(-dt * 6));
          b.rotation.set(0, 0, 0);
        }
      });
      stumps.forEach((s, i) => (s.rotation.z = (i - 1) * -0.05 * smooth(1.95, 2.1, c) * (1 - smooth(4, 5, c))));
      zing.emissiveIntensity = 0.7 + Math.sin(t * 2) * 0.2 + (c > 1.9 && c < 4.6 ? 6 * (Math.sin(t * 26) > -0.2 ? 1 : 0.35) : 0);
      ball.getWorldPosition(worldBall);
      bids.forEach((b, i) => {
        const inAt = smooth(i * 0.05, 0.3 + i * 0.05, c);
        const out = i === winner ? smooth(4.4, 3.2, c) : smooth(1.05 + ((i * 7) % 10) * 0.06, 0.9 + ((i * 7) % 10) * 0.06, c);
        const idle = 0.055 + 0.035 * Math.sin(t * 0.7 + i * 1.7);
        b.uniforms.uB.value.copy(worldBall);
        b.uniforms.uP.value = (idle + inAt * out * (i === winner ? 1.5 : 1.1)) * v;
      });
    },
  };
}
