import {
  Camera, Color, HalfFloatType, MathUtils, NoToneMapping, PCFShadowMap, PerspectiveCamera, Plane, Raycaster, Scene, ShaderMaterial, Sphere,
  Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { FullScreenQuad, Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  CAM_R, RIPPLES, STEP, group as stopGroup, makeForest, makeMist, makeReeds, makeRockMaterial, makeRocks,
  makeSky, makeSparks, makeTerrain, makeWater,
} from "./environment";
import { U } from "./glsl";
import { NO_REFLECT, makeKit, type Kit, type WorldSet } from "./kit";
import { Word } from "./letters";
import { LAKE_ANGLES, LOOKS, lerpLook, makeLook } from "./looks";
import { makeBoat, makeLanterns, type BoatMonument, type LanternMonument, type Monument } from "./monuments";
import { clamp, mix, smooth } from "./noise";
import { SETS } from "./sets";

/** The stops that share the lake, in order. Everything between 0 and the Toolkit is a project with its own set. */
const FIRST_LAKE = SETS.length + 1;
const lakeIndex = (stop: number) => (stop === 0 ? 0 : stop - FIRST_LAKE + 1);
const isLake = (stop: number) => stop === 0 || stop >= FIRST_LAKE;

const LAKE_TITLES: [string, string[]][] = [
  ["Charan Adithya", ["Charan", "Adithya"]],
  ["Toolkit", ["Toolkit"]],
  ["", [""]],
  ["Say hello", ["Say", "hello"]],
];

/** How far the picture moves up on wide screens, as a share of the height. Short windows need more, since the copy takes a bigger share. */
const wideLift = (h: number) => clamp(0.085 * (810 / h) ** 2, 0.03, 0.15);

/** Draws the current stop, or two stops with a waterline between them while you travel. */
class StagePass extends Pass {
  constructor(private paint: (renderer: WebGLRenderer, target: WebGLRenderTarget) => void) {
    super();
    this.needsSwap = false;
  }
  render(renderer: WebGLRenderer, _write: WebGLRenderTarget, read: WebGLRenderTarget) {
    this.paint(renderer, read);
  }
}

export interface WorldOptions {
  skills: { category: string; items: string[] }[];
  labelFont: string;
  reducedMotion: boolean;
  onFrame?: (p: number) => void;
}

export class World {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(38, 1, 0.1, 420);
  private setCams = [new PerspectiveCamera(38, 1, 0.3, 260), new PerspectiveCamera(38, 1, 0.3, 260)];
  private sets: WorldSet[] = [];
  private kit: Kit;
  private assets: Promise<void>;
  private rts: WebGLRenderTarget[];
  private wipe: FullScreenQuad;
  private wipeAt = 0;
  private views: { scene: Scene; camera: Camera }[] = [];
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
  private lake: { monument: Monument | null; word: Word; pivot: ReturnType<typeof stopGroup> }[] = [];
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
  private surface = new Plane(new Vector3(0, 1, 0), 0);
  private hitPoint = new Vector3();
  private lastRipple = new Vector3(999, 0, 999);
  private ripple = 0;
  private hoverX: number | null = null;
  private cleanup: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, private opt: WorldOptions) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
    this.renderer.info.autoReset = false;
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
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
    const monuments: (Monument | null)[] = [makeBoat({ x: 4.2, z: 2.6, s: 0.4, ry: -0.35 }, { x: 1.5, z: 2.4, s: 0.34, ry: -0.4 }), this.lanterns, drifting, this.letterBoat];
    LAKE_TITLES.forEach(([text, wrap], i) => {
      const pivot = stopGroup(LAKE_ANGLES[i]);
      const word = i === 1 ? new Word(text, wrap, 9, 2.7) : i === 3 ? new Word(text, wrap, 8.2, 4.6, -3.7) : new Word(text, wrap);
      pivot.add(word.group);
      const monument = monuments[i];
      if (monument) pivot.add(monument.group);
      this.scene.add(pivot);
      this.lake.push({ monument, word, pivot });
    });
    const { kit, ready } = makeKit(this.renderer, small, opt.labelFont);
    this.kit = kit;
    this.assets = ready;
    for (const c of this.setCams) c.layers.enable(NO_REFLECT);
    this.camera.layers.enable(NO_REFLECT);

    const rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new StagePass((r, target) => this.paint(r, target)));
    this.rts = [0, 1].map(() => new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 2 }));
    this.wipe = new FullScreenQuad(
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { tA: { value: this.rts[0].texture }, tB: { value: this.rts[1].texture }, uW: { value: 0 }, uTime: U.uTime, uAspect: { value: 1 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
        fragmentShader: `uniform sampler2D tA,tB; uniform float uW,uTime,uAspect; varying vec2 vUv;
          float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
          float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          void main(){
            float x=vUv.x*uAspect;
            float wave=(n(vec2(x*1.6-uTime*.5,uW*3.))-.5)*.16+(n(vec2(x*5.+uTime*.8,uW*5.))-.5)*.035;
            float line=mix(-.14,1.14,uW)+wave*sin(uW*3.1416);
            float d=vUv.y-line;                       // above the line: where you were
            float near=exp(-abs(d)*11.);
            vec2 bend=vec2((n(vec2(x*7.,vUv.y*9.-uTime))-.5)*.05,-.05*sign(d))*near;
            vec3 a=texture2D(tA,vUv+bend+vec2(0.,uW*.06)).rgb, b=texture2D(tB,vUv+bend-vec2(0.,(1.-uW)*.06)).rgb;
            vec3 c=mix(b,a,smoothstep(-.0015,.0015,d));
            c+=(a+b)*.5*exp(-abs(d)*190.)*1.4+(a+b)*.12*near;
            gl_FragColor=vec4(c,1.);
          }`,
      }),
    );
    this.bloom = new UnrealBloomPass(new Vector2(4, 4), 0.4, 0.7, 1.0);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(
      new ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uMotion: { value: 0 }, uFade: { value: 1 }, uAspect: { value: 1 }, uExposure: { value: 1 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
        fragmentShader: `uniform sampler2D tDiffuse; uniform float uExposure; uniform float uTime,uMotion,uFade,uAspect; varying vec2 vUv;
          float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
          vec3 shoulder(vec3 x){ vec3 a=vec3(.68); vec3 hi=a+(1.-a)*tanh((x-a)/(1.-a)); return mix(x,hi,step(a,x)); }
          void main(){
            vec2 q=vUv-.5; float r=dot(q,q);
            float ca=(.0009+uMotion*.006)*r*4.;
            vec3 c=vec3(texture2D(tDiffuse,vUv-q*ca).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv+q*ca).b);
            c*=(1.-r*.55)*uExposure;
            c=shoulder(max(c,0.));
            c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
            float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.16);
            c=mix(c,c*c*(3.-2.*c),.32);
            float g=h(gl_FragCoord.xy+fract(uTime)*917.)-.5;
            c+=g*.02;
            gl_FragColor=vec4(c*uFade,1.);
          }`,
      }),
    );
    this.composer.addPass(this.grade);
    this.listen();
    this.resize();
  }

  /** Build and draw every stop behind the loader, so nothing compiles or uploads mid-scroll. */
  async warm() {
    const rest = () => new Promise((r) => setTimeout(r));
    for (const make of SETS) {
      this.sets.push(make(this.kit));
      await rest();
    }
    this.resize();
    await this.assets;
    for (const s of this.lake) s.pivot.visible = true;
    this.applyLook(0);
    // Compiling early only avoids stutter: the first frames below finish whatever is left, so don't wait forever
    const compiled = Promise.all([this.renderer.compileAsync(this.scene, this.camera), ...this.sets.map((s) => this.renderer.compileAsync(s.scene, this.setCams[0]))]);
    await Promise.race([compiled, new Promise((r) => setTimeout(r, 8000))]);
    const goal = this.target;
    const intro = this.intro;
    this.intro = 1;
    for (let i = 0; i <= this.end; i++) {
      this.target = this.p = i;
      this.frame(performance.now());
      await rest();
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

  private get end() {
    return SETS.length + LAKE_TITLES.length - 1;
  }

  // -- Controls used by the interface --------------------------------------
  setProgress(p: number, instant = false) {
    this.target = clamp(p, 0, this.end);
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
    return (isLake(stop) ? this.lake[lakeIndex(stop)]?.monument : this.sets[stop - 1])?.act?.() ?? "";
  }
  highlight(stop: number, i: number | null) {
    if (isLake(stop)) this.lanterns.highlight(i);
    else this.sets[stop - 1]?.highlight?.(i);
  }
  sail() {
    this.letterBoat.sail();
  }
  /** Which stop's monument is under the pointer, if any. */
  pick(x: number, y: number) {
    const i = Math.round(this.p);
    if (isLake(i)) return -1;
    const s = this.sets[i - 1];
    if (!s?.act || !this.views.length) return -1;
    this.ray.setFromCamera(new Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1), this.views[this.wipeAt > 0.5 ? this.views.length - 1 : 0].camera);
    return this.ray.ray.intersectsSphere(new Sphere(s.focus, s.radius)) ? i : -1;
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
    for (const c of [this.camera, ...this.setCams]) {
      c.aspect = w / h;
      c.fov = this.narrow ? 52 : w / h < 1.4 ? 43 : 38;
      c.updateProjectionMatrix();
    }
    (this.wipe.material as ShaderMaterial).uniforms.uAspect.value = w / h;
    this.applyDpr();
    const vw = this.visibleWidth();
    for (const s of this.lake) {
      s.word.layout(vw, this.narrow);
      s.monument?.fit?.(Math.max(s.word.height, 0), vw, this.narrow);
    }
    for (const s of this.sets) {
      const r = (this.narrow && s.narrowRig) || s.rig;
      const wide = (vw * r.r) / CAM_R;
      s.word.layout(wide, this.narrow);
      s.fit?.(s.word.height, wide, this.narrow);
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
    const k = this.dpr * 0.8; // two worlds at once, and both are moving
    for (const rt of this.rts) rt.setSize(Math.round(this.w * k), Math.round(this.h * k));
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
    const az = mix(LAKE_ANGLES[i], LAKE_ANGLES[j], pe - i) * STEP + Math.PI - MathUtils.degToRad(L.sunAz);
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
    return L.bloom;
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
    this.p += clamp(step, -dt * 4, dt * 4);
    if (Math.abs(this.target - this.p) < 0.0004) this.p = this.target;
    this.close += (this.closeTarget - this.close) * (1 - Math.exp(-dt * 2.6));
    const pk = 1 - Math.exp(-dt * 2.4);
    this.pointerSmooth.x += (this.pointer.x - this.pointerSmooth.x) * pk;
    this.pointerSmooth.y += (this.pointer.y - this.pointerSmooth.y) * pk;

    const i0 = Math.min(Math.floor(this.p), this.end);
    const i1 = Math.min(i0 + 1, this.end);
    const f = this.p - i0;
    const travel = Math.sin(f * Math.PI);
    let bloom: number;
    let exposure = 1;
    this.views.length = 0;
    if (isLake(i0) && isLake(i1) && i0 > 0) {
      // One continuous shore: the camera simply travels
      this.wipeAt = 0;
      bloom = this.drawLake(lakeIndex(i0) + smooth(0.06, 0.94, f), dt);
      this.views.push({ scene: this.scene, camera: this.camera });
    } else {
      const w = smooth(0.2, 0.8, f);
      this.wipeAt = w;
      const show = (stop: number, slot: number) => {
        const d = this.p - stop;
        if (isLake(stop)) {
          const b = this.drawLake(lakeIndex(stop) + clamp(d, -0.5, 0.5) * 0.18, dt, 1 - smooth(0.12, 0.8, Math.abs(d)));
          this.views.push({ scene: this.scene, camera: this.camera });
          return [b, 1];
        }
        const s = this.sets[stop - 1];
        this.poseSet(s, this.setCams[slot], d, dt);
        this.views.push({ scene: s.scene, camera: this.setCams[slot] });
        return [s.bloom, s.exposure];
      };
      const a = w < 1 ? show(i0, 0) : null;
      const b = w > 0 ? show(i1, 1) : null;
      bloom = a && b ? mix(a[0], b[0], w) : (a ?? b)![0];
      exposure = a && b ? mix(a[1], b[1], w) : (a ?? b)![1];
      if (!a) this.wipeAt = 0;
    }
    this.bloom.strength = bloom;
    this.grade.uniforms.uExposure.value = exposure;
    this.grade.uniforms.uMotion.value = travel;
    this.renderer.info.reset();
    this.composer.render(dt);
    this.opt.onFrame?.(this.p);
  }

  private paint(renderer: WebGLRenderer, target: WebGLRenderTarget) {
    const [a, b] = this.views;
    if (!b) {
      renderer.setRenderTarget(target);
      renderer.render(a.scene, a.camera);
      return;
    }
    [a, b].forEach((v, i) => {
      renderer.setRenderTarget(this.rts[i]);
      renderer.render(v.scene, v.camera);
    });
    (this.wipe.material as ShaderMaterial).uniforms.uW.value = this.wipeAt;
    renderer.setRenderTarget(target);
    this.wipe.render(renderer);
  }

  private get lookAround() {
    return this.opt.reducedMotion ? new Vector2() : this.pointerSmooth;
  }

  /** Places the camera in a project's set. d is how far past the stop you are: negative on the way in. */
  private poseSet(s: WorldSet, cam: PerspectiveCamera, d: number, dt: number) {
    const { x: px, y: py } = this.lookAround;
    const c = this.close;
    const rig = (this.narrow && s.narrowRig) || s.rig;
    const v = smooth(0.72, 0.1, Math.abs(d));
    const e = smooth(0, 0.8, Math.abs(d)) * Math.sign(d);
    const az = px * 0.06 + e * 0.32;
    const radius = mix(rig.r - e * 2.6, rig.r * (this.narrow ? 0.96 : 0.78), c);
    const height = mix(rig.h + py * 0.35 + Math.max(e, 0) * 2.4 + Math.max(-e, 0) * 0.6, rig.h + 1 + py * 0.3, c);
    const look = mix(rig.look + e * 0.8, s.focus.y - (this.narrow ? 2.2 : 0.2), c);
    cam.position.set(Math.sin(az) * radius + s.focus.x * c * 0.5, Math.max(0.5, height), Math.cos(az) * radius);
    cam.lookAt(s.focus.x * c + px * 0.2, look, s.focus.z * c);
    this.shiftView(cam, c, (this.narrow ? s.narrowLift ?? 0.1 : wideLift(this.h)) * (1 - c));
    let hover: number | null = null;
    if (this.pointerActive && !this.opt.reducedMotion && !this.narrow && Math.abs(d) < 0.1 && c < 0.1) {
      this.ray.setFromCamera(this.pointer, cam);
      const at = this.ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), 0), new Vector3());
      if (at && at.y > -0.2 && at.y < s.word.height + 0.3) hover = at.x;
    }
    s.word.update(v * (1 - smooth(0.05, 0.7, c)), hover, dt, this.time);
    s.update({ t: this.time, dt, v, close: c, px: (this.h * this.dpr) / (2 * Math.tan(MathUtils.degToRad(cam.fov / 2))) });
  }

  /** Case studies keep their text on the left, so the subject moves right. Lift raises the picture clear of the copy at the foot. */
  private shiftView(cam: PerspectiveCamera, c: number, lift = 0) {
    const side = this.narrow ? 0 : 0.21 * c;
    if (side > 0.0005 || lift > 0.0005) cam.setViewOffset(this.w, this.h, -this.w * side, this.h * lift, this.w, this.h);
    else if (cam.view?.enabled) cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /** Poses the lake at position q along its own stops and returns the bloom it wants. */
  private drawLake(q: number, dt: number, presence = 1) {
    const pe = clamp(q, 0, this.lake.length - 1);
    const bloom = this.applyLook(pe);
    const i = Math.min(Math.floor(pe), LOOKS.length - 1);
    const j = Math.min(i + 1, LOOKS.length - 1);
    const travel = i === 0 ? 0 : Math.sin((pe - i) * Math.PI);
    const { x: px, y: py } = this.lookAround;
    const opening = 1 - Math.pow(1 - this.intro, 3);
    // The intro stands alone, so leaving it only leans the camera; the other three share a shoreline
    const angle = i === 0 ? LAKE_ANGLES[0] + pe : q < 1 ? LAKE_ANGLES[1] + (q - 1) : mix(LAKE_ANGLES[i], LAKE_ANGLES[j], pe - i);
    const az = angle * STEP + px * 0.055;
    const radius = CAM_R + (1 - opening) * 7 - travel * 1.2;
    const height = mix(2.15, 1.15, travel) + py * 0.3 + (1 - opening) * 1.6;
    const look = mix(this.narrow ? 1.35 : 2.55, 2.2, travel) + (1 - opening) * 2.2;
    this.camera.position.set(Math.sin(az) * radius, height, Math.cos(az) * radius);
    this.camera.lookAt(px * 0.15, look, 0);
    this.shiftView(this.camera, 0, (this.narrow ? 0 : wideLift(this.h)) * smooth(0.9, 0.1, Math.abs(pe - 1)) * (i === 0 && pe < 0.5 ? 0 : 1));
    this.touchWater(Math.round(pe));
    const pxPerUnit = (this.h * this.dpr) / (2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2)));
    this.lake.forEach((s, k) => {
      const alone = k === 0 || i === 0;
      const d = alone ? (Math.round(pe) === k ? 0 : 1) : Math.abs(pe - k);
      const v = smooth(0.62, 0.08, d) * presence * (k === 0 ? smooth(0.15, 1, this.intro) : 1);
      s.pivot.visible = v > 0.001;
      if (!s.pivot.visible) return;
      s.word.colors(this.look.letter, this.look.letterSide);
      s.word.update(v, k === Math.round(pe) && !this.narrow ? this.hoverX : null, dt, this.time);
      if (s.monument) {
        s.monument.group.position.y = -(1 - v) * (k === 1 ? 0 : 9);
        s.monument.update({ t: this.time, dt, v, close: 0, px: pxPerUnit });
      }
    });
    return bloom;
  }

  private touchWater(k: number) {
    this.hoverX = null;
    if (!this.pointerActive || this.opt.reducedMotion) return;
    this.ray.setFromCamera(this.pointer, this.camera);
    const hit = this.ray.ray.intersectPlane(this.surface, this.hitPoint);
    if (hit && hit.distanceTo(this.camera.position) < 34 && hit.distanceTo(this.lastRipple) > 0.7) {
      this.lastRipple.copy(hit);
      (this.water.uniforms.uRipples.value as Vector3[])[this.ripple].set(hit.x, hit.z, this.time);
      this.ripple = (this.ripple + 1) % RIPPLES;
    }
    // Where does the pointer cross the plane the letters stand in?
    const a = LAKE_ANGLES[k] * STEP;
    const n = new Vector3(Math.sin(a), 0, Math.cos(a));
    const at = this.ray.ray.intersectPlane(new Plane(n, 0), new Vector3());
    if (at && at.y > -0.3 && at.y < this.lake[k].word.height + 0.4) {
      this.hoverX = at.x * Math.cos(a) - at.z * Math.sin(a);
    }
  }
}
