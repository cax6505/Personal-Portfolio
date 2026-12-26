import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, FogExp2, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, RepeatWrapping, Scene, ShaderMaterial, TorusGeometry,
  TubeGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { U } from "../glsl";
import { canvas, gloss, glowPoints, letterMaterials, shadows, studio, sun, type Kit, type WorldSet } from "../kit";
import { Word } from "../letters";
import { mix, rng } from "../noise";

export const PROVIDERS = ["Groq", "Gemini", "OpenRouter", "OVHcloud"] as const;
const HUES = ["#ff6a3d", "#5b9dff", "#b07bff", "#2fe0c0"];

/** ModelRoute: a data hall at night. Prompts leave the router and run down fibre to four providers. */
export function makeServers(kit: Kit): WorldSet {
  const scene = new Scene();
  scene.background = new Color("#03070d");
  scene.fog = new FogExp2("#061420", 0.021);
  scene.environment = studio(kit.renderer, "#16384a", "#03060a", [
    { at: [0, 14, 0], size: [2, 30], color: "#c8f4ff", power: 9 },
    { at: [-9, 14, 0], size: [1.2, 30], color: "#c8f4ff", power: 6 },
    { at: [9, 14, 0], size: [1.2, 30], color: "#c8f4ff", power: 6 },
    { at: [-14, 5, 10], size: [6, 8], color: "#ffb48a", power: 3 },
    { at: [15, 5, 6], size: [5, 9], color: "#5fd8ff", power: 4 },
  ]);
  scene.environmentIntensity = 0.75;
  scene.add(new HemisphereLight("#9fdcf0", "#05080c", 0.35), sun("#d6f3ff", 1.5, [-7, 17, 13], [0, 1, -3], 13, kit.small ? 1024 : 2048));
  const core = new PointLight("#8af0ff", 44, 26, 1.8);
  scene.add(core);

  // Polished floor tiles
  const tile = canvas(512, 512, (c) => {
    c.fillStyle = "#2a3138";
    c.fillRect(0, 0, 512, 512);
    const r = rng(3);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "0,0,0"},${r() * 0.05})`;
      c.fillRect(r() * 512, r() * 512, 2, 2);
    }
    c.strokeStyle = "#0a0d10";
    c.lineWidth = 5;
    c.strokeRect(0, 0, 512, 512);
  });
  tile.wrapS = tile.wrapT = RepeatWrapping;
  tile.repeat.set(40, 40);
  const floor = new Mesh(new PlaneGeometry(90, 90), new MeshStandardMaterial({ map: tile, roughness: 0.28, metalness: 0.1, color: "#9aa8b4" }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -18;
  floor.receiveShadow = true;
  scene.add(floor);
  gloss(floor, { res: kit.small ? 512 : 1024, strength: 0.85, blur: 2.4, bump: 0.02, fresnel: 0.6 });

  // Racks. The front is drawn once and lit by its own small lamps.
  const r = rng(8);
  const units: [number, number, number][] = [];
  const front = canvas(384, 1152, (c) => {
    c.fillStyle = "#0b0f14";
    c.fillRect(0, 0, 384, 1152);
    let y = 22;
    while (y < 1120) {
      const h = [30, 30, 62, 94][Math.floor(r() * 4)];
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "#303a45");
      g.addColorStop(0.12, "#1b222a");
      g.addColorStop(1, "#0e1318");
      c.fillStyle = g;
      c.fillRect(26, y, 332, h - 5);
      c.fillStyle = "#060809";
      if (h > 60) for (let x = 40; x < 250; x += 26) c.fillRect(x, y + 9, 21, h - 24);
      else for (let x = 40; x < 250; x += 7) c.fillRect(x, y + 9, 4, h - 22);
      c.fillStyle = "#56626e";
      c.fillRect(30, y + h / 2 - 5, 4, 8);
      c.fillRect(350, y + h / 2 - 5, 4, 8);
      for (let k = 0; k < 4; k++) units.push([270 + k * 20, y + h / 2 - 2, r()]);
      y += h;
    }
    c.fillStyle = "#1d242c";
    c.fillRect(0, 0, 20, 1152);
    c.fillRect(364, 0, 20, 1152);
  });
  const W = 2.3;
  const H = 6.9;
  const D = 2.6;
  for (const z of [-3, -14]) for (const x of [-6, 6]) {
    const l = new PointLight("#bfefff", 70, 18, 1.7);
    l.position.set(x, 9, z);
    scene.add(l);
  }
  const body = new MeshStandardMaterial({ color: "#12181f", roughness: 0.42, metalness: 0.7 });
  const face = new MeshStandardMaterial({ map: front, roughness: 0.38, metalness: 0.45, color: "#ffffff", emissive: "#3f7f95", emissiveMap: front, emissiveIntensity: 1.3 });
  const spots: [number, number, number][] = [];
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) spots.push([s * 11.4, -1.2 - i * (W + 0.06), s]);
  const boxes = new InstancedMesh(new BoxGeometry(D, H, W), body, spots.length);
  const faces = new InstancedMesh(new PlaneGeometry(W * 0.98, H * 0.985), face, spots.length);
  const o = new Object3D();
  const leds = glowPoints(spots.length * (kit.small ? 26 : 56));
  let k = 0;
  spots.forEach(([x, z, s], i) => {
    o.position.set(x, H / 2, z);
    o.rotation.set(0, 0, 0);
    o.updateMatrix();
    boxes.setMatrixAt(i, o.matrix);
    o.position.x = x - s * (D / 2 + 0.01);
    o.rotation.y = -s * (Math.PI / 2);
    o.updateMatrix();
    faces.setMatrixAt(i, o.matrix);
    for (let n = 0; n < leds.pos.count / spots.length; n++) {
      const [ux, uy, q] = units[Math.floor(r() * units.length)];
      leds.pos.setXYZ(k, x - s * (D / 2 + 0.04), H * (1 - uy / 1152), z + s * (ux / 384 - 0.5) * W);
      const c = q < 0.62 ? [0.1, 1.2, 0.9] : q < 0.88 ? [0.2, 0.6, 1.5] : [1.5, 0.6, 0.1];
      leds.col.setXYZW(k, c[0], c[1], c[2], 0.17);
      leds.blink.setXY(k, r() < 0.7 ? 1 + r() * 9 : 0, r() * 6.28);
      k++;
    }
  });
  boxes.frustumCulled = faces.frustumCulled = false;
  scene.add(boxes, faces, leds.points);

  // Ceiling: light strips, trays, bundled cable
  const strip = new MeshBasicMaterial({ color: new Color(2.6, 3.4, 3.7) });
  const steel = new MeshStandardMaterial({ color: "#27323c", roughness: 0.4, metalness: 0.85 });
  const bars: BoxGeometry[] = [];
  const glow: BoxGeometry[] = [];
  for (const x of [-7.4, 0, 7.4]) glow.push(new BoxGeometry(0.28, 0.06, 52).translate(x, 11.4, -20));
  for (let i = 0; i < 22; i++) bars.push(new BoxGeometry(26, 0.35, 0.22).translate(0, 11.9, 4 - i * 2.4));
  for (const x of [-4.2, 4.2]) for (const dx of [-0.8, 0.8]) bars.push(new BoxGeometry(0.1, 0.32, 52).translate(x + dx, 9.7, -20));
  scene.add(new Mesh(mergeGeometries(glow), strip), new Mesh(mergeGeometries(bars), steel));
  const bundles = [-4.2, 4.2].flatMap((x) => Array.from({ length: 9 }, (_, i) => {
    const pts = Array.from({ length: 12 }, (_, n) => new Vector3(x - 0.62 + i * 0.155, 9.82 + Math.sin(n * 1.9 + i) * 0.05, 5 - n * 4.4));
    return new TubeGeometry(new CatmullRomCurve3(pts), 60, 0.07, 6);
  }));
  scene.add(new Mesh(mergeGeometries(bundles), new MeshStandardMaterial({ color: "#1c5f78", roughness: 0.5 })));
  // The light at the end of the hall
  const end = new Mesh(new PlaneGeometry(20.2, 12), new ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; void main(){ float d=length((vUv-vec2(.5,.36))*vec2(1.5,1.)); float door=step(abs(vUv.x-.5),.16)*step(vUv.y,.62); float gap=step(.004,abs(vUv.x-.5)); vec3 c=mix(vec3(.05,.2,.26),vec3(.004,.018,.03),smoothstep(0.,.5,d)); float bars=.75+.25*step(.12,fract(vUv.y*22.)); c=mix(c,vec3(.10,.42,.5)*bars*gap,door*smoothstep(.75,.1,vUv.y)); gl_FragColor=vec4(c,1.); }`,
  }));
  end.position.set(0, 6, -41);
  scene.add(end);

  // Four provider cabinets with lit signs
  const cabinets = PROVIDERS.map((name, i) => {
    const g = new Group();
    const hue = new Color(HUES[i]);
    const shell = new Mesh(new RoundedBoxGeometry(3, 7.4, 2.2, 3, 0.12), new MeshPhysicalMaterial({ color: "#0d1218", roughness: 0.25, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.1 }));
    shell.position.y = 3.7;
    const sign = canvas(512, 128, (c) => {
      c.fillStyle = "#fff";
      c.font = `600 84px ${kit.font}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(name, 256, 70, 490);
    });
    const signMat = new MeshBasicMaterial({ map: sign, transparent: true, color: hue.clone().multiplyScalar(2.4) });
    const label = new Mesh(new PlaneGeometry(2.7, 0.675), signMat);
    label.position.set(0, 6.72, 1.12);
    const slits: BoxGeometry[] = [];
    for (let n = 0; n < 15; n++) slits.push(new BoxGeometry(2.3, 0.05, 0.03).translate(0, 5.9 - n * 0.36, 1.12));
    const slitMat = new MeshBasicMaterial({ color: hue.clone() });
    g.add(shell, label, new Mesh(mergeGeometries(slits), slitMat));
    g.position.set([-7.1, -3.65, 3.65, 7.1][i], 0, -8.4 + (i === 0 || i === 3 ? 1 : 0));
    g.rotation.y = [0.3, 0.12, -0.12, -0.3][i];
    scene.add(g);
    shadows(g);
    return { g, signMat, slitMat, hue, up: 1, shown: 1 };
  });

  // The router
  const hub = new Group();
  hub.position.set(0, 5.75, -4.4);
  scene.add(hub);
  const chrome = new MeshPhysicalMaterial({ color: "#c9d8e2", metalness: 1, roughness: 0.16 });
  const rings = [1.5, 1.18].map((rad, i) => {
    const m = new Mesh(new TorusGeometry(rad, 0.1 - i * 0.025, 20, 90), chrome);
    hub.add(m);
    return m;
  });
  const glass = new Mesh(new IcosahedronGeometry(0.86, 1), new MeshPhysicalMaterial({ color: "#aef3ff", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.38, clearcoat: 1, flatShading: true, envMapIntensity: 2.4 }));
  const heart = new Mesh(new IcosahedronGeometry(0.42, 2), new MeshBasicMaterial({ color: new Color(1.0, 2.2, 2.5) }));
  hub.add(glass, heart);
  const post = new Mesh(new CylinderGeometry(0.06, 0.06, 6, 10).translate(0, 4.5, 0), steel);
  hub.add(post);
  shadows(hub);

  // Fibre: one line in, four out
  const fibre = (pts: Vector3[], color: Color, speed: number) => {
    const uniforms = { uC: { value: color.clone() }, uTime: U.uTime, uOn: { value: 1 }, uS: { value: speed }, uHot: { value: 0 } };
    const m = new Mesh(
      new TubeGeometry(new CatmullRomCurve3(pts), 90, 0.062, 10),
      new ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 vUv; varying vec3 vN,vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `uniform vec3 uC; uniform float uTime,uOn,uS,uHot; varying vec2 vUv; varying vec3 vN,vV; void main(){ float c=max(dot(normalize(vN),normalize(vV)),0.); float p=fract(vUv.x*2.-uTime*uS); float q=smoothstep(.72,.98,p)*smoothstep(1.,.985,p); vec3 base=uC*(.1+.25*pow(1.-c,2.)); gl_FragColor=vec4(base+(uC*3.+.8)*q*uOn*(1.+uHot)*(.4+.6*c),1.); }`,
      }),
    );
    scene.add(m);
    return uniforms;
  };
  const from = hub.position;
  const lines = cabinets.map((c, i) => {
    const e = c.g.position;
    const s = Math.sign(e.x);
    return fibre([from.clone().add(new Vector3(s * 1.45, 0.15, 0)), new Vector3(mix(from.x, e.x, 0.5), 7.3 + (i % 3 ? 0 : 0.8), -5.4), new Vector3(e.x, 9 - (i % 3 ? 0.3 : 0), e.z), new Vector3(e.x, 7.35, e.z)], c.hue, 0.55);
  });
  fibre([new Vector3(1.2, 0.05, 15), new Vector3(1.0, 0.08, 6), new Vector3(0.2, 0.4, -1.6), new Vector3(-0.4, 3, -3.4), new Vector3(0, 4.6, -4.3)], new Color("#dffcff"), 0.7);

  const word = new Word("ModelRoute", ["Model", "Route"], 15.2, 4.6, 0, letterMaterials("#f4feff", "#0aa3bd", { rough: 0.24, coat: 1, glow: 0.22 }));
  scene.add(word.group);
  let down = -1;
  const focus = new Vector3(0, 5, -5);

  return {
    scene, word, focus, radius: 3.2, bloom: 0.42, exposure: 1.05,
    rig: { r: 15, h: 2.1, look: 3.1 },
    narrowRig: { r: 17, h: 2.4, look: 2.6 },
    fit(h, _vw, narrow) {
      hub.position.y = narrow ? 8.6 : 5.75;
      hub.visible = true;
      focus.set(0, narrow ? 7 : 4.9, -6);
    },
    act() {
      down = down === PROVIDERS.length - 1 ? -1 : down + 1;
      if (down < 0) return "Every provider is back. Traffic spreads out again.";
      return `${PROVIDERS[down]} is down. Its prompts move to ${PROVIDERS[(down + 1) % PROVIDERS.length]}.`;
    },
    update({ t, dt, v, px }) {
      leds.mat.uniforms.uPx.value = px;
      rings[0].rotation.set(Math.PI / 2 + Math.sin(t * 0.5) * 0.35, t * 0.35, 0);
      rings[1].rotation.set(t * 0.5, 0.6 + t * 0.4, 0);
      glass.rotation.set(t * 0.2, t * 0.28, 0);
      heart.scale.setScalar(1 + Math.sin(t * 3) * 0.06);
      core.position.copy(hub.position).add(new Vector3(0, -0.4, 1.4));
      core.intensity = (52 + Math.sin(t * 3) * 6) * v;
      const e = 1 - Math.exp(-dt * 7);
      cabinets.forEach((c, i) => {
        c.up += ((i === down ? 0 : 1) - c.up) * e;
        const flick = i === down && Math.sin(t * 31) * Math.sin(t * 13) > 0.55 ? 0.35 : 0;
        const p = c.up + flick;
        c.signMat.color.copy(c.hue).multiplyScalar(2.4 * p);
        c.signMat.color.r += (1 - c.up) * 1.1;
        c.slitMat.color.copy(c.hue).multiplyScalar(0.12 + 1.1 * p * (0.7 + 0.3 * Math.sin(t * 2 + i)));
        lines[i].uOn.value = c.up;
        lines[i].uHot.value += ((down >= 0 && i === (down + 1) % 4 ? 1.6 : 0) - lines[i].uHot.value) * e;
      });
    },
  };
}
