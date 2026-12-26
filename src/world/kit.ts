import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, DynamicDrawUsage,
  LinearFilter, LinearMipmapLinearFilter, LoadingManager, Material, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  PlaneGeometry, PMREMGenerator, Points, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Texture,
  TextureLoader, Vector2, Vector3, WebGLRenderer, type Object3D,
} from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { U } from "./glsl";
import type { Word } from "./letters";

/** What every set needs to build itself. */
export interface Kit {
  renderer: WebGLRenderer;
  small: boolean;
  font: string;
  tex(name: string, opt?: { repeat?: [number, number]; color?: boolean }): Texture;
}

export interface Frame {
  t: number;
  dt: number;
  /** 0 = gone, 1 = fully present. */
  v: number;
  /** 0 = home composition, 1 = case-study close-up. */
  close: number;
  px: number; // device pixels per world unit at distance 1
}

/** One project's own place: its scene, its title, and what happens when you press it. */
export interface WorldSet {
  scene: Scene;
  word: Word;
  /** Where the case-study camera looks. */
  focus: Vector3;
  radius: number;
  bloom: number;
  exposure: number;
  /** Camera distance, height and look-at height for the home composition. */
  rig: { r: number; h: number; look: number };
  narrowRig?: { r: number; h: number; look: number };
  /** How far the picture rises on phones, as a share of the height. */
  narrowLift?: number;
  update(f: Frame): void;
  act?(): string;
  /** Draws attention to one part of the set, or none. */
  highlight?(i: number | null): void;
  fit?(titleHeight: number, visibleWidth: number, narrow: boolean): void;
}

/** Objects on this layer are drawn for the viewer but skipped in reflections. */
export const NO_REFLECT = 1;

export function makeKit(renderer: WebGLRenderer, small: boolean, font: string) {
  const manager = new LoadingManager();
  const loader = new TextureLoader(manager);
  let pending = false;
  const ready = new Promise<void>((done) => {
    manager.onLoad = done;
    setTimeout(() => (pending ? undefined : done()), 0);
    setTimeout(done, 12000); // a slow image must never hold the whole page back
  });
  const kit: Kit = {
    renderer,
    small,
    font,
    tex(name, opt = {}) {
      pending = true;
      const t = loader.load(name);
      if (opt.color) t.colorSpace = SRGBColorSpace;
      t.anisotropy = small ? 4 : 8;
      if (opt.repeat) {
        t.wrapS = t.wrapT = RepeatWrapping;
        t.repeat.set(...opt.repeat);
      }
      return t;
    },
  };
  return { kit, ready };
}

export interface Card {
  at: [number, number, number];
  size: [number, number];
  color: string;
  power: number;
}

/** Lighting for shiny things: soft boxes placed around the set, baked into an environment map. */
export function studio(renderer: WebGLRenderer, top: string, bottom: string, cards: Card[], base = 1) {
  const s = new Scene();
  s.add(
    new Mesh(
      new SphereGeometry(50, 32, 16),
      new ShaderMaterial({
        side: BackSide,
        uniforms: { a: { value: new Color(top).multiplyScalar(base) }, b: { value: new Color(bottom).multiplyScalar(base) } },
        vertexShader: `varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec3 vP; uniform vec3 a,b; void main(){ gl_FragColor=vec4(mix(b,a,smoothstep(-.35,.7,vP.y)),1.); }`,
      }),
    ),
  );
  for (const c of cards) {
    const m = new Mesh(new PlaneGeometry(...c.size), new MeshBasicMaterial({ color: new Color(c.color).multiplyScalar(c.power), side: DoubleSide }));
    m.position.set(...c.at);
    m.lookAt(0, 0, 0);
    s.add(m);
  }
  const gen = new PMREMGenerator(renderer);
  const env = gen.fromScene(s, 0.02).texture;
  gen.dispose();
  return env;
}

export function sun(color: string, power: number, at: [number, number, number], target: [number, number, number], span: number, map: number) {
  const l = new DirectionalLight(color, power);
  l.position.set(...at);
  l.target.position.set(...target);
  if (map) {
    l.castShadow = true;
    l.shadow.mapSize.set(map, map);
    const c = l.shadow.camera;
    c.left = c.bottom = -span;
    c.right = c.top = span;
    c.near = 1;
    c.far = 80;
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.03;
    l.shadow.radius = 5;
  }
  return l;
}

/** Face and edge materials for a title that stands in a lit room. */
export function letterMaterials(face: string, side: string, opt: { rough?: number; metal?: number; glow?: number; coat?: number } = {}): Material[] {
  const f = new MeshPhysicalMaterial({
    color: face, roughness: opt.rough ?? 0.42, metalness: opt.metal ?? 0, clearcoat: opt.coat ?? 0.5, clearcoatRoughness: 0.22,
  });
  if (opt.glow) {
    f.emissive.set(face);
    f.emissiveIntensity = opt.glow;
  }
  const s = new MeshPhysicalMaterial({ color: side, roughness: 0.38, metalness: opt.metal ?? 0, clearcoat: opt.coat ?? 0.5, clearcoatRoughness: 0.2 });
  return [f, s];
}

/** Adds a blurred planar reflection to a standard material, so polished floors carry the scene above them. */
export function gloss(mesh: Mesh<BufferGeometry, MeshStandardMaterial>, opt: { res: number; strength: number; blur: number; bump?: number; fresnel?: number; tint?: string }) {
  const mirror = new Reflector(mesh.geometry, { textureWidth: opt.res, textureHeight: Math.round(opt.res * 0.6), clipBias: 0.001, multisample: 0 });
  const rt = mirror.getRenderTarget();
  rt.texture.generateMipmaps = true;
  rt.texture.minFilter = LinearMipmapLinearFilter;
  const matrix = (mirror.material as ShaderMaterial).uniforms.textureMatrix;
  const uniforms = {
    tMirror: { value: rt.texture }, uMirror: matrix, uStrength: { value: opt.strength }, uBlur: { value: opt.blur },
    uBump: { value: opt.bump ?? 0.02 }, uFres: { value: opt.fresnel ?? 0.9 }, uTint: { value: new Color(opt.tint ?? "#ffffff") },
  };
  mesh.material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 uMirror; varying vec4 vMirror;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMirror=uMirror*vec4(position,1.);");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D tMirror; uniform float uStrength,uBlur,uBump,uFres; uniform vec3 uTint; varying vec4 vMirror;")
      .replace(
        "#include <opaque_fragment>",
        `{
          vec3 Vm=normalize(vViewPosition);
          vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
          vec2 muv=vMirror.xy/vMirror.w+(normal-up).xy*uBump;
          float lod=uBlur*(.35+roughnessFactor);
          float w=.0011*exp2(lod);
          vec3 r=textureLod(tMirror,muv,lod).rgb*.28;
          r+=(textureLod(tMirror,muv+vec2(w,w*.6),lod).rgb+textureLod(tMirror,muv+vec2(-w,w*.7),lod).rgb+textureLod(tMirror,muv+vec2(w*.5,-w),lod).rgb+textureLod(tMirror,muv+vec2(-w*.6,-w*.9),lod).rgb)*.18;
          float F=mix(1.-uFres,1.,pow(1.-clamp(dot(normal,Vm),0.,1.),3.));
          outgoingLight=outgoingLight*(1.-F*uStrength*.6)+min(r,vec3(6.))*uTint*F*uStrength;
        }
        #include <opaque_fragment>`,
      );
  };
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if ((camera as Object3D).userData.mirrored) return;
    mirror.matrixWorld.copy(mesh.matrixWorld);
    mesh.visible = false;
    (mirror.onBeforeRender as unknown as (r: unknown, s: unknown, c: unknown) => void)(renderer, scene, camera);
    mesh.visible = true;
  };
  return {
    uniforms,
    resize: (w: number, h: number) => rt.setSize(Math.max(64, Math.round(w)), Math.max(64, Math.round(h))),
  };
}

export function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, color = true) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new CanvasTexture(el);
  if (color) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A lit screen showing a real capture of the project. */
export function screen(map: Texture, w: number, h: number, power = 1) {
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  return new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, color: new Color(power, power, power) }));
}

/** Soft additive points: lamps, LEDs, camera flashes. aC is colour and size, aK is blink rate and phase. */
export function glowPoints(count: number) {
  const geo = new BufferGeometry();
  const pos = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const col = new BufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage);
  const blink = new BufferAttribute(new Float32Array(count * 2), 2);
  geo.setAttribute("position", pos);
  geo.setAttribute("aC", col);
  geo.setAttribute("aK", blink);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uPx: { value: 1 }, uGain: { value: 1 }, uTime: U.uTime },
    vertexShader: `attribute vec4 aC; attribute vec2 aK; uniform float uPx,uTime; varying vec3 vC;
      void main(){ float b=aK.x>0.?smoothstep(.25,.75,.5+.5*sin(uTime*aK.x+aK.y)):1.; vC=aC.rgb*(aK.x>0.?.15+.85*b:1.); vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(aC.a*uPx/-mv.z,1.,420.); }`,
    fragmentShader: `uniform float uGain; varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-d); gl_FragColor=vec4(vC*uGain*(pow(a,3.)*.8+pow(a,14.)*2.4),1.); }`,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 7;
  return { points, pos, col, blink, mat };
}

/** A visible shaft of light from a to b. */
export function beam(a: Vector3, b: Vector3, r0: number, r1: number, color: string, power: number) {
  const len = a.distanceTo(b);
  const g = new PlaneGeometry(2, 1);
  const uniforms = { uA: { value: a.clone() }, uB: { value: b.clone() }, uR: { value: new Vector2(r0, r1) }, uC: { value: new Color(color) }, uP: { value: power }, uTime: U.uTime, uL: { value: len } };
  const m = new Mesh(
    g,
    new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms,
      vertexShader: `uniform vec3 uA,uB; uniform vec2 uR; varying vec2 vQ; varying float vD; void main(){ float t=position.y+.5; vec3 c=mix(uA,uB,t); vec3 d=normalize(uB-uA); vec3 s=normalize(cross(d,cameraPosition-c)); vec3 w=c+s*position.x*mix(uR.x,uR.y,t); vQ=vec2(position.x,t); vec4 mv=viewMatrix*vec4(w,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uC; uniform float uP,uTime,uL; varying vec2 vQ; varying float vD; void main(){ float e=pow(max(0.,1.-abs(vQ.x)),2.2); float f=mix(1.,.18,vQ.y)*smoothstep(0.,.02,vQ.y)*smoothstep(1.,.7,vQ.y); float n=.8+.2*sin(vQ.y*uL*.7-uTime*.8+vQ.x*3.); gl_FragColor=vec4(uC*e*f*n*uP*smoothstep(1.,6.,vD),1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  m.layers.set(NO_REFLECT);
  return { mesh: m, uniforms };
}

const up = new Vector3(0, 1, 0);
/** Turns something built along +Y so it points from a to b. */
export function aim(a: Vector3, b: Vector3) {
  return new Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize());
}

export function shadows(o: Object3D, cast = true, receive = true) {
  o.traverse((m) => {
    m.castShadow = cast;
    m.receiveShadow = receive;
  });
  return o;
}
