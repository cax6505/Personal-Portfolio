import {
  Color, HalfFloatType, MathUtils, PerspectiveCamera, Plane, Raycaster, Scene, ShaderMaterial, Sphere, Vector2, Vector3,
  WebGLRenderer, WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  CAM_R, NO_REFLECT, RIPPLES, STEP, group as stopGroup, makeForest, makeMist, makeReeds, makeRockMaterial, makeRocks,
  makeSky, makeSparks, makeTerrain, makeWater,
} from "./environment";
import { U } from "./glsl";
import { Word } from "./letters";
import { LOOKS, lerpLook, makeLook } from "./looks";
import { makeBall, makeBoat, makeDisk, makeLanterns, makePrism, makeTree, type BoatMonument, type LanternMonument, type Monument } from "./monuments";
import { clamp, mix, smooth } from "./noise";

export interface WorldOptions {
  skills: { category: string; items: string[] }[];
  labelFont: string;
  reducedMotion: boolean;
  onFrame?: (p: number) => void;
}

/** Titles by stop, with the line breaks used on narrow screens. */
const TITLES: [string, string[]][] = [
  ["Charan Adithya", ["Charan", "Adithya"]],
  ["DraftForge", ["Draft", "Forge"]],
  ["ModelRoute", ["Model", "Route"]],
  ["Predictive Sales", ["Predictive", "Sales"]],
  ["SaveSpace", ["Save", "Space"]],
  ["Toolkit", ["Toolkit"]],
  ["", [""]],
  ["Say hello", ["Say", "hello"]],
];

export class World {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(38, 1, 0.1, 420);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;
  private sky = makeSky();
  private water = makeWater(512, 512);
  private terrain = makeTerrain();
  private reeds: ReturnType<typeof makeReeds>;
  private mist = makeMist();
  private sparks: ReturnType<typeof makeSparks>;
  private rockRidge = { value: new Color() };
  private words: Word[] = [];
  private stops: { monument: Monument | null; word: Word; pivot: ReturnType<typeof stopGroup> }[] = [];
  private lanterns: LanternMonument;
  private letterBoat: BoatMonument;
  private look = makeLook();

  private target = 0;
  private p = 0;
  private closeTarget = 0;
  private close = 0;
  private intro = 0;
  private started = false;
  private paused = false;
  private raf = 0;
  private last = 0;
  private time = 20;
  private dpr = 1;
  private previousDpr = 1;
  private sum = 0;
  private count = 0;
  private before = 0;
  private settled = false;
  private w = 1;
  private h = 1;
  private narrow = false;
  private pointer = new Vector2(0, 0);
  private pointerSmooth = new Vector2(0, 0);
  private pointerActive = false;
  private ray = new Raycaster();
  private lake = new Plane(new Vector3(0, 1, 0), 0);
  private hitPoint = new Vector3();
  private lastRipple = new Vector3(999, 0, 999);
  private ripple = 0;
  private hoverX: number | null = null;
  private cleanup: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, private opt: WorldOptions) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
    this.renderer.info.autoReset = false;
    const small = Math.min(window.innerWidth, window.innerHeight) < 600;
    this.dpr = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 1.5);

    const forest = makeForest(this.terrain.uniforms.uRidge, this.terrain.uniforms.uLit, small ? 1600 : 3600);
    this.reeds = makeReeds(small ? 420 : 900);
    this.sparks = makeSparks(small ? 260 : 620);
    const rockMat = makeRockMaterial(this.rockRidge);
    this.scene.add(
      this.sky.mesh, this.terrain.mesh, forest, this.water.mesh, this.reeds.mesh, makeRocks(rockMat), this.mist.mesh, this.sparks.mesh,
    );

    this.lanterns = makeLanterns(opt.skills, opt.labelFont);
    this.letterBoat = makeBoat({ x: -1.5, z: 4.6, s: 0.55, ry: 0.5 }, { x: 0.9, z: 2.6, s: 0.5, ry: 0.6 });
    const drifting = makeBoat({ x: 5, z: 2.4, s: 0.62, ry: -0.55 }, { x: 1.6, z: -9, s: 0.5, ry: -0.5 });
    const monuments: (Monument | null)[] = [
      makeBoat({ x: 4.2, z: 2.6, s: 0.4, ry: -0.35 }, { x: 1.5, z: 2.4, s: 0.34, ry: -0.4 }),
      makeBall(), makePrism(), makeTree(this.rockRidge, small ? 5200 : 11000), makeDisk(), this.lanterns, drifting, this.letterBoat,
    ];
    TITLES.forEach(([text, wrap], i) => {
      const pivot = stopGroup(i);
      const word = i === 5 ? new Word(text, wrap, 9, 2.7) : i === 7 ? new Word(text, wrap, 8.2, 4.6, -3.7) : new Word(text, wrap);
      pivot.add(word.group);
      const monument = monuments[i];
      if (monument) pivot.add(monument.group);
      this.scene.add(pivot);
      this.words.push(word);
      this.stops.push({ monument, word, pivot });
    });
    this.camera.layers.enable(NO_REFLECT);

    const rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new Vector2(4, 4), 0.4, 0.7, 1.0);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(
      new ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uMotion: { value: 0 }, uFade: { value: 1 }, uAspect: { value: 1 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
        fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uMotion,uFade,uAspect; varying vec2 vUv;
          float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
          vec3 shoulder(vec3 x){ vec3 a=vec3(.68); vec3 hi=a+(1.-a)*tanh((x-a)/(1.-a)); return mix(x,hi,step(a,x)); }
          void main(){
            vec2 q=vUv-.5; float r=dot(q,q);
            float ca=(.0009+uMotion*.006)*r*4.;
            vec3 c=vec3(texture2D(tDiffuse,vUv-q*ca).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv+q*ca).b);
            c*=1.-r*.55;
            c=shoulder(max(c,0.));
            c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
            float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.16);
            c=mix(c,c*c*(3.-2.*c),.32);
            float g=h(gl_FragCoord.xy+fract(uTime)*917.)-.5;
            c+=g*.032;
            gl_FragColor=vec4(c*uFade,1.);
          }`,
      }),
    );
    this.composer.addPass(this.grade);
    this.listen();
    this.resize();
  }

  /** Compile everything up front so the first scroll never stutters. */
  async warm() {
    for (const s of this.stops) s.pivot.visible = true;
    this.applyLook(0);
    await this.renderer.compileAsync(this.scene, this.camera);
    // Draw each stop once behind the loader: buffers upload and shaders link now, not mid-scroll.
    const goal = this.target;
    const intro = this.intro;
    this.intro = 1;
    for (let i = 0; i < this.stops.length; i++) {
      this.target = this.p = i;
      this.frame(performance.now());
      await new Promise((r) => setTimeout(r));
    }
    this.intro = intro;
    this.target = this.p = goal;
    this.frame(performance.now());
  }

  start() {
    this.started = true;
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      if (this.paused || document.hidden) {
        this.last = now;
        return;
      }
      this.frame(now);
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(loop);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.cleanup.forEach((f) => f());
    this.composer.dispose();
    this.renderer.dispose();
  }

  // -- Controls used by the interface --------------------------------------
  setProgress(p: number, instant = false) {
    this.target = clamp(p, 0, this.stops.length - 1);
    if (instant || this.opt.reducedMotion) this.p = this.target;
  }
  setClose(on: boolean) {
    this.closeTarget = on ? 1 : 0;
    if (this.opt.reducedMotion) this.close = this.closeTarget;
  }
  setPaused(v: boolean) {
    this.paused = v;
  }
  act(stop: number) {
    return this.stops[stop]?.monument?.act?.() ?? "";
  }
  highlight(g: number | null) {
    this.lanterns.highlight(g);
  }
  sail() {
    this.letterBoat.sail();
  }
  /** Which stop's monument is under the pointer, if any. */
  pick(x: number, y: number) {
    const i = Math.round(this.p);
    const m = this.stops[i]?.monument;
    if (!m?.act) return -1;
    this.ray.setFromCamera(new Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1), this.camera);
    const c = m.focus.clone().applyAxisAngle(new Vector3(0, 1, 0), i * STEP);
    return this.ray.ray.intersectsSphere(new Sphere(c, m.radius)) ? i : -1;
  }
  stats() {
    return { p: this.p, dpr: this.dpr, calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles };
  }

  // -- Internals ------------------------------------------------------------
  private listen() {
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      window.addEventListener(k, f, o);
      this.cleanup.push(() => window.removeEventListener(k, f, o));
    };
    on("resize", () => this.resize());
    on("pointermove", (e) => {
      this.pointer.set((e.clientX / this.w) * 2 - 1, -(e.clientY / this.h) * 2 + 1);
      this.pointerActive = true;
    }, { passive: true });
    on("pointerdown", (e) => {
      this.pointer.set((e.clientX / this.w) * 2 - 1, -(e.clientY / this.h) * 2 + 1);
      this.lastRipple.set(999, 0, 999);
      this.pointerActive = true;
    }, { passive: true });
  }

  private resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    // Mobile address bars change the height constantly; the canvas is sized in lvh so this rarely fires.
    this.w = w;
    this.h = h;
    this.narrow = w / h < 0.95;
    this.camera.aspect = w / h;
    this.camera.fov = this.narrow ? 52 : w / h < 1.4 ? 43 : 38;
    this.applyDpr();
    const vw = this.visibleWidth();
    for (const s of this.stops) {
      if (s.word) s.word.layout(vw, this.narrow);
      s.monument?.fit?.(Math.max(s.word.height, 0), vw, this.narrow);
    }
  }

  private visibleWidth() {
    return 2 * CAM_R * Math.tan(MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect;
  }

  private applyDpr() {
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.w, this.h, false);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(this.w, this.h);
    this.bloom.setSize(this.w * this.dpr * 0.5, this.h * this.dpr * 0.5);
    this.water.mesh.getRenderTarget().setSize(Math.round(this.w * this.dpr * 0.5), Math.round(this.h * this.dpr * 0.5));
    this.sparks.uniforms.uPx.value = this.dpr;
  }

  /**
   * Holds the frame rate by trading resolution. Works on averages over 80 frames.
   * If a drop doesn't help, the limit is elsewhere (a 30 Hz display, battery saver),
   * so the resolution goes back up and stays there.
   */
  private adapt(dt: number) {
    if (dt > 0.12) return;
    this.sum += dt;
    if (++this.count < 80) return;
    const avg = this.sum / this.count;
    this.sum = this.count = 0;
    if (this.settled) return;
    if (this.before && avg > this.before * 0.94) {
      this.dpr = this.previousDpr;
      this.settled = true;
      this.applyDpr();
      return;
    }
    this.before = 0;
    if (avg > 1 / 54 && this.dpr > 0.75) {
      this.before = avg;
      this.previousDpr = this.dpr;
      this.dpr = Math.max(0.75, this.dpr * (avg > 1 / 38 ? 0.72 : 0.87));
      this.applyDpr();
    }
  }

  private applyLook(pe: number) {
    const i = Math.min(Math.floor(pe), LOOKS.length - 1);
    const j = Math.min(i + 1, LOOKS.length - 1);
    const L = this.look;
    lerpLook(L, LOOKS[i], LOOKS[j], pe - i);
    U.uZenith.value.copy(L.zenith);
    U.uMid.value.copy(L.mid);
    U.uHorizon.value.copy(L.horizon);
    U.uSunCol.value.copy(L.sun);
    U.uSunPow.value = L.sunPow;
    U.uSunSize.value = L.sunSize;
    U.uAmb.value = L.ambient;
    U.uKey.value = L.key;
    // Fog swells mid-journey so arrivals and departures happen inside weather
    const travel = Math.sin((pe - i) * Math.PI);
    U.uFogD.value = L.fogD * (1 + travel * 0.9);
    const az = pe * STEP + Math.PI - MathUtils.degToRad(L.sunAz);
    const el = MathUtils.degToRad(L.sunEl);
    U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
    this.sky.uniforms.uCloud.value.copy(L.cloud);
    this.sky.uniforms.uCloudAmt.value = L.cloudAmt;
    this.sky.uniforms.uStars.value = L.stars;
    this.terrain.uniforms.uRidge.value.copy(L.ridge);
    this.terrain.uniforms.uLit.value.copy(L.ridgeLit);
    this.rockRidge.value.copy(L.ridge);
    (this.water.uniforms.uDeep.value as Color).copy(L.deep);
    this.reeds.uniforms.uReed.value.copy(L.reed);
    this.reeds.uniforms.uGust.value = travel;
    this.mist.uniforms.uMist.value.copy(L.mist);
    this.mist.uniforms.uAmt.value = L.mistAmt + travel * 0.35;
    this.sparks.uniforms.uCol.value.copy(L.spark);
    this.sparks.uniforms.uAmt.value = L.sparkAmt;
    this.bloom.strength = L.bloom;
    this.grade.uniforms.uMotion.value = travel;
  }

  private frame(now: number) {
    const raw = Math.min((now - this.last) / 1000, 0.25);
    this.last = now;
    const dt = Math.min(raw, 1 / 20);
    if (this.started) this.adapt(raw);
    const calm = this.opt.reducedMotion ? 0.25 : 1;
    this.time += dt * calm;
    U.uTime.value = this.time;
    this.grade.uniforms.uTime.value = this.opt.reducedMotion ? 0 : this.time;
    if (this.started) this.intro = this.opt.reducedMotion ? 1 : Math.min(1, this.intro + dt / 2.6);

    // Progress: smooth the scroll, then add a rest around every stop
    const step = (this.target - this.p) * (1 - Math.exp(-dt * 4.2));
    this.p += clamp(step, -dt * 2.4, dt * 2.4);
    if (Math.abs(this.target - this.p) < 0.0004) this.p = this.target;
    const i0 = Math.floor(this.p);
    const f = this.p - i0;
    const pe = i0 + smooth(0.06, 0.94, f);
    this.close += (this.closeTarget - this.close) * (1 - Math.exp(-dt * 2.6));
    this.applyLook(pe);

    // Camera: orbit the lake, dipping close to the water between stops
    const travel = Math.sin((pe - Math.floor(pe)) * Math.PI);
    const pk = 1 - Math.exp(-dt * 2.4);
    this.pointerSmooth.x += (this.pointer.x - this.pointerSmooth.x) * pk;
    this.pointerSmooth.y += (this.pointer.y - this.pointerSmooth.y) * pk;
    const px = this.opt.reducedMotion ? 0 : this.pointerSmooth.x;
    const py = this.opt.reducedMotion ? 0 : this.pointerSmooth.y;
    const opening = 1 - Math.pow(1 - this.intro, 3);
    const az = pe * STEP + px * 0.055;
    const near = Math.round(pe);
    const focus = this.stops[near].monument?.focus;
    const c = this.close;
    const radius = mix(CAM_R + (1 - opening) * 7, this.narrow ? 14 : 11.2, c) - travel * 1.2;
    const height = mix(mix(2.15, 1.15, travel) + py * 0.3 + (1 - opening) * 1.6, 3.1 + py * 0.3, c);
    const lookY = mix(mix(this.narrow ? 1.35 : 2.55, 2.2, travel) + (1 - opening) * 2.2, focus ? Math.max(focus.y - (this.narrow ? 2.2 : 0.35), 2) : 3.4, c);
    this.camera.position.set(Math.sin(az) * radius, height, Math.cos(az) * radius);
    const fx = (focus?.x ?? 0) * c;
    const baseAz = pe * STEP;
    this.camera.lookAt(Math.cos(baseAz) * fx + px * 0.15, lookY, -Math.sin(baseAz) * fx);
    if (c > 0.002 && !this.narrow) this.camera.setViewOffset(this.w, this.h, -this.w * 0.21 * c, 0, this.w, this.h);
    else if (this.camera.view?.enabled) this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    this.touchWater();

    const pxPerUnit = (this.h * this.dpr) / (2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2)));
    for (let i = 0; i < this.stops.length; i++) {
      const s = this.stops[i];
      const d = Math.abs(pe - i);
      const v = smooth(0.62, 0.08, d) * (i === 0 ? smooth(0.15, 1, this.intro) : 1);
      const on = v > 0.001;
      s.pivot.visible = on;
      if (!on) continue;
      s.word.colors(this.look.letter, this.look.letterSide);
      s.word.update(v * (1 - smooth(0.05, 0.75, c)), i === near && !this.narrow ? this.hoverX : null, dt, this.time);
      if (s.monument) {
        s.monument.group.position.y = -(1 - v) * (i === 5 ? 0 : 9);
        s.monument.update({ t: this.time, dt, v, close: c, px: pxPerUnit });
      }
    }
    this.renderer.info.reset();
    this.composer.render(dt);
    this.opt.onFrame?.(this.p);
  }

  private touchWater() {
    this.hoverX = null;
    if (!this.pointerActive || this.opt.reducedMotion) return;
    this.ray.setFromCamera(this.pointer, this.camera);
    const hit = this.ray.ray.intersectPlane(this.lake, this.hitPoint);
    if (hit && hit.distanceTo(this.camera.position) < 34 && hit.distanceTo(this.lastRipple) > 0.7) {
      this.lastRipple.copy(hit);
      (this.water.uniforms.uRipples.value as Vector3[])[this.ripple].set(hit.x, hit.z, this.time);
      this.ripple = (this.ripple + 1) % RIPPLES;
    }
    // Where does the pointer cross the plane the letters stand in?
    const i = Math.round(this.p);
    const n = new Vector3(Math.sin(i * STEP), 0, Math.cos(i * STEP));
    const at = this.ray.ray.intersectPlane(new Plane(n, 0), new Vector3());
    if (at && at.y > -0.3 && at.y < this.stops[i].word.height + 0.4) {
      this.hoverX = at.x * Math.cos(i * STEP) - at.z * Math.sin(i * STEP);
    }
  }
}
