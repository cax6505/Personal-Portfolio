import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, DynamicDrawUsage, Group,
  InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, Points,
  ShaderMaterial, Vector3,
} from "three";
import { COMMON, U } from "./glsl";
import { mix, rng, smooth } from "./noise";

export interface Frame {
  t: number;
  dt: number;
  /** 0 = submerged and hidden, 1 = fully present. */
  v: number;
  /** 0 = home composition, 1 = case-study close-up. */
  close: number;
  px: number; // device pixels per world unit at distance 1
}

export interface Monument {
  group: Group;
  /** Where to look, in the monument's local space. */
  focus: Vector3;
  radius: number;
  update(f: Frame): void;
  /** Runs the interaction and returns a short status for the interface. */
  act?(): string;
  fit?(titleHeight: number, visibleWidth: number, narrow: boolean): void;
}

const LIT_VERT = `varying vec3 vW,vN,vP,vL; void main(){ vP=position; vL=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;

function glowPoints(count: number) {
  const geo = new BufferGeometry();
  const pos = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
  const col = new BufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage);
  geo.setAttribute("position", pos);
  geo.setAttribute("aC", col);
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uPx: { value: 1 } },
    vertexShader: `attribute vec4 aC; uniform float uPx; varying vec3 vC; void main(){ vC=aC.rgb; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(aC.a*uPx/-mv.z,400.); }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-d); gl_FragColor=vec4(vC*(pow(a,3.)*.8+pow(a,14.)*2.4),1.); }`,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 7;
  return { points, pos, col, mat };
}

// ---------------------------------------------------------------------------
// Toolkit: every skill is a lantern with its name on the paper.
// ---------------------------------------------------------------------------
export interface LanternMonument extends Monument {
  highlight(group: number | null): void;
}

export function makeLanterns(groups: { category: string; items: string[] }[], fontFamily: string): LanternMonument {
  const group = new Group();
  const all = groups.flatMap((g, gi) => g.items.map((name) => ({ name, gi })));
  const n = all.length;
  const COLS = 5;
  const ROWS = Math.ceil(n / COLS);
  const CW = 400;
  const CH = 300;
  const canvas = document.createElement("canvas");
  canvas.width = COLS * CW;
  canvas.height = ROWS * CH;
  const g2 = canvas.getContext("2d")!;
  g2.fillStyle = "#000";
  g2.fillRect(0, 0, canvas.width, canvas.height);
  g2.fillStyle = "#fff";
  g2.textAlign = "center";
  g2.textBaseline = "middle";
  all.forEach((s, i) => {
    const x = (i % COLS) * CW + CW / 2;
    const y = Math.floor(i / COLS) * CH + CH / 2;
    const words = s.name.replace(" (", "\n(").split("\n").flatMap((l) => (l.length > 11 && l.includes(" ") ? splitWords(l) : [l]));
    let size = 104;
    const fits = () => {
      g2.font = `600 ${size}px ${fontFamily}`;
      return words.every((w) => g2.measureText(w).width < CW * 0.82) && words.length * size * 1.02 < CH * 0.86;
    };
    while (!fits() && size > 24) size -= 4;
    words.forEach((w, j) => g2.fillText(w, x, y + (j - (words.length - 1) / 2) * size * 1.02));
  });
  const tex = new CanvasTexture(canvas);
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = 8;

  // Lantern body: a paper sleeve that narrows towards the base
  const body = new BoxGeometry(1, 1.12, 1, 1, 8, 1);
  const bp = body.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < bp.count; i++) {
    const y = bp.getY(i) / 1.12 + 0.5;
    const k = 0.4 + 0.12 * Math.pow(Math.max(y, 0), 0.7);
    bp.setX(i, Math.sign(bp.getX(i)) * k);
    bp.setZ(i, Math.sign(bp.getZ(i)) * k);
  }
  body.computeVertexNormals();
  const geo = new InstancedBufferGeometry();
  geo.index = body.index;
  for (const a of ["position", "normal", "uv"]) geo.setAttribute(a, body.getAttribute(a));
  const aA = new InstancedBufferAttribute(new Float32Array(n * 4), 4); // xyz, scale
  const aB = new InstancedBufferAttribute(new Float32Array(n * 4), 4); // cell x, cell y, phase, yaw
  const aG = new InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(DynamicDrawUsage); // group, brightness
  geo.setAttribute("aA", aA);
  geo.setAttribute("aB", aB);
  geo.setAttribute("aG", aG);
  geo.instanceCount = n;
  const uniforms = { ...U, tLabel: { value: tex }, uV: { value: 0 } };
  const mat = new ShaderMaterial({
    side: DoubleSide,
    uniforms,
    vertexShader: `attribute vec4 aA,aB; attribute vec2 aG; uniform float uTime,uV; varying vec2 vUv,vCell; varying vec3 vN,vW; varying float vB,vPh,vY,vHue;
      void main(){ float air=step(.9,aA.y); float yaw=aB.w+sin(uTime*.35+aB.z)*.2;
        float e=clamp(uV*1.6-fract(aB.z)*.6,0.,1.); e=1.-pow(1.-e,3.);
        vec3 p=position; float c=cos(yaw),s=sin(yaw); float tilt=sin(uTime*.7+aB.z*3.)*.05;
        p.x+=p.y*tilt; p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)*aA.w;
        vec3 o=aA.xyz; o.y=mix(o.y-air*5.-(1.-air)*2.5,o.y,e); o.y+=sin(uTime*.55+aB.z)*mix(.03,.13,air); o.x+=sin(uTime*.21+aB.z*2.)*.12*air;
        vec4 w=modelMatrix*vec4(p+o,1.); vW=w.xyz; vN=vec3(c*normal.x+s*normal.z,normal.y,-s*normal.x+c*normal.z); vUv=uv; vCell=aB.xy; vB=aG.y*e; vHue=aG.x; vPh=aB.z; vY=position.y/1.12+.5;
        gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON}
      uniform sampler2D tLabel; varying vec2 vUv,vCell; varying vec3 vN,vW; varying float vB,vPh,vY,vHue;
      void main(){
        float flick=.9+.1*vnoise(vec2(uTime*5.,vPh*9.));
        vec3 deepC=mix(vec3(.95,.2,.045),vec3(.9,.36,.06),fract(vHue*.37));
        vec3 warm=mix(vec3(1.25,.86,.42),deepC,smoothstep(.12,1.05,vY+(vnoise(vUv*vec2(3.,30.))-.5)*.06));
        float side=min(1.,abs(vUv.x-.5)*2.); warm*=1.-.3*pow(side,6.);
        float rib=smoothstep(.0,.08,abs(fract(vY*6.)-.5)); warm*=.9+.1*rib;
        vec2 cuv=(vCell+vec2(vUv.x,1.-vUv.y))/vec2(${COLS}.,${ROWS}.); cuv.y=1.-cuv.y;
        float ink=abs(vN.y)>.7?0.:texture2D(tLabel,cuv).r;
        if(!gl_FrontFacing) { ink=0.; warm*=1.25; }
        if(vN.y<-.7) warm*=1.5; 
        vec3 c=warm*flick*vB;
        c=mix(c,vec3(.13,.018,.012),ink*.94);
        gl_FragColor=vec4(mix(applyFog(c,vW),c,.6),1.);
      }`,
  });
  const lanterns = new Mesh(geo, mat);
  lanterns.frustumCulled = false;
  group.add(lanterns);

  // Distant lanterns, too far away to read
  const FAR = 150;
  const glow = glowPoints(FAR + n);
  group.add(glow.points);
  const rr = rng(12);
  const farP = Array.from({ length: FAR }, () => {
    const a = (rr() - 0.5) * 2.1;
    const d = 20 + rr() * 34;
    return { x: Math.sin(a) * d, z: 8 - Math.cos(a) * d, y: rr() < 0.4 ? 0.15 : 1 + Math.pow(rr(), 1.3) * 15, ph: rr() * 6.28, s: 0.5 + rr() * 0.7 };
  });

  const bright = new Float32Array(n).fill(1);
  let hl: number | null = null;
  return {
    group,
    focus: new Vector3(0, 5, 0),
    radius: 0,
    highlight(g) {
      hl = g;
    },
    fit(h, vw, narrow) {
      const r = rng(8);
      const pts: [number, number, number, number][] = [];
      // Slots are chosen in screen space, so no two names cover each other.
      const cols = narrow ? 4 : 11;
      const air = narrow ? 24 : 33;
      for (let i = 0; i < n; i++) {
        if (i < air) {
          const row = Math.floor(i / cols);
          const rows = Math.ceil(air / cols);
          const inRow = Math.min(cols, air - row * cols);
          const fx = ((i % cols) + 0.5 + (row % 2 ? 0.22 : -0.22)) / inRow - 0.5 + (r() - 0.5) * 0.045;
          const depth = narrow ? -1 - r() * 3 : -0.5 - r() * 5;
          const spread = (CAMR - depth) / CAMR;
          const y0 = h + (narrow ? 1.15 : 0.98);
          const y1 = narrow ? 7.0 : 5.35;
          const y = mix(y0, y1, rows > 1 ? row / (rows - 1) : 0) + (r() - 0.5) * 0.5;
          pts.push([fx * vw * (narrow ? 0.92 : 0.94) * spread, 2.2 + (y - 2.2) * spread, depth, (narrow ? 0.66 : 0.76) * (0.84 + r() * 0.26) * spread]);
        } else {
          const j = i - air;
          const m = n - air;
          const z = 1.1 + (j % 3) * 0.85;
          const reach = (vw * (CAMR - z)) / CAMR / 2;
          // Wide screens: float to either side of the title. Narrow: a row in front of it.
          const left = Math.floor(m / 2);
          const x = narrow
            ? ((j + 0.5) / m - 0.5) * reach * 1.8
            : j < left ? -reach * (0.5 + (0.46 * (j + 0.5)) / left) : reach * (0.5 + (0.46 * (j - left + 0.5)) / (m - left));
          pts.push([x, narrow ? 0.36 : 0.42, narrow ? 5.4 + (j % 2) * 0.8 : z, narrow ? 0.5 : 0.66]);
        }
      }
      // Spread the groups through the scene instead of row by row
      const order = Array.from({ length: n }, (_, i) => (i * (n % 11 ? 11 : 13)) % n);
      for (let i = 0; i < n; i++) {
        const p = pts[order[i]];
        aA.setXYZW(i, p[0], p[1], p[2], p[3]);
        aB.setXYZW(i, i % COLS, Math.floor(i / COLS), r() * 6.28, (r() - 0.5) * 0.35 - p[0] * 0.03);
        aG.setXY(i, all[i].gi, 1);
      }
      aA.needsUpdate = aB.needsUpdate = aG.needsUpdate = true;
      this.focus.set(0, 5, 0);
    },
    update({ t, dt, v, px }) {
      uniforms.uV.value = v;
      const pa = glow.pos.array as Float32Array;
      const ca = glow.col.array as Float32Array;
      for (let i = 0; i < n; i++) {
        const want = hl === null ? 1 : all[i].gi === hl ? 1.5 : 0.22;
        bright[i] += (want - bright[i]) * (1 - Math.exp(-dt * 6));
        aG.setY(i, bright[i]);
        pa.set([aA.getX(i), aA.getY(i) - 0.1, aA.getZ(i) - 0.2], i * 3);
        const b = bright[i] * v * 0.2;
        ca.set([b, b * 0.42, b * 0.12, aA.getW(i) * 4], i * 4);
      }
      aG.needsUpdate = true;
      for (let i = 0; i < FAR; i++) {
        const f = farP[i];
        const k = n + i;
        pa.set([f.x + Math.sin(t * 0.1 + f.ph) * 0.5, f.y + Math.sin(t * 0.3 + f.ph) * 0.15, f.z], k * 3);
        const b = (0.5 + 0.2 * Math.sin(t * 2 + f.ph * 5)) * v * (hl === null ? 1 : 0.5);
        ca.set([b * 1.3, b * 0.55, b * 0.16, f.s], k * 4);
      }
      glow.pos.needsUpdate = glow.col.needsUpdate = true;
      glow.mat.uniforms.uPx.value = px;
    },
  };
}
const CAMR = 15;

function splitWords(s: string) {
  const w = s.split(" ");
  let best = 1;
  let diff = Infinity;
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length);
    if (d < diff) {
      diff = d;
      best = i;
    }
  }
  return [w.slice(0, best).join(" "), w.slice(best).join(" ")];
}

// ---------------------------------------------------------------------------
// The paper boat: it drifts through the quiet scenes and carries your message.
// ---------------------------------------------------------------------------
export interface BoatMonument extends Monument {
  sail(): void;
}

export function makeBoat(place: { x: number; z: number; s: number; ry: number }, narrowPlace: typeof place): BoatMonument {
  const group = new Group();
  const boat = new Group();
  group.add(boat);
  const v = {
    B: [-2, 1.02, 0], S: [2, 1.02, 0], K1: [-1, 0, 0], K2: [1, 0, 0],
    L1: [-0.86, 0.72, 0.6], L2: [0.86, 0.72, 0.6], R1: [-0.86, 0.72, -0.6], R2: [0.86, 0.72, -0.6],
    P: [0, 1.95, 0], A: [-0.95, 0.42, 0.12], C: [0.95, 0.42, 0.12], D: [-0.95, 0.42, -0.12], E: [0.95, 0.42, -0.12],
  } as const;
  const tris: (keyof typeof v)[][] = [
    ["B", "K1", "L1"], ["K1", "K2", "L2"], ["K1", "L2", "L1"], ["K2", "S", "L2"],
    ["B", "R1", "K1"], ["K1", "R2", "K2"], ["K1", "R1", "R2"], ["K2", "R2", "S"],
    ["A", "C", "P"], ["D", "P", "E"],
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  for (const t of tris) t.forEach((k, i) => {
    pos.push(...v[k]);
    uv.push(i === 1 ? 1 : 0, i === 2 ? 1 : 0);
  });
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geo.computeVertexNormals();
  const mesh = new Mesh(
    geo,
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: U,
      vertexShader: `varying vec2 vUv; ${LIT_VERT.replace("vP=position;", "vP=position; vUv=uv;")}`,
      fragmentShader: `${COMMON} varying vec2 vUv; varying vec3 vW,vN,vP,vL;
        void main(){ vec3 V=normalize(cameraPosition-vW),N=normalize(vN); if(dot(N,V)<0.) N=-N;
          N=normalize(N+(vnoise3(vP*7.)-.5)*.12);
          float e=min(min(vUv.x,vUv.y),1.-vUv.x-vUv.y); float crease=smoothstep(.02,.0,e);
          vec3 alb=vec3(.86,.13,.06)*(.94+.06*vnoise3(vP*40.));
          // faint ruled lines: it was folded from a page of notes
          float rule=smoothstep(.04,.0,abs(fract(vP.y*6.5+vP.x*.6)-.5))*.16; alb=mix(alb,vec3(1.,.55,.4),rule);
          vec3 c=lit(alb,N,V,10.,.03)*.82; c+=alb*uSunCol*uSunPow*pow(max(dot(-V,uSunDir),0.),2.)*.22; c-=crease*.08*c;
          c*=1.-.35*smoothstep(.16,.02,vW.y);
          gl_FragColor=vec4(applyFog(c,vW),1.); }`,
    }),
  );
  boat.add(mesh);
  let sailing = 0;
  let base = place;
  return {
    group,
    focus: new Vector3(place.x, 1, place.z),
    radius: 1.4,
    fit(_h, _vw, narrow) {
      base = narrow ? narrowPlace : place;
      this.focus.set(base.x, 1, base.z);
    },
    sail() {
      sailing = 0.0001;
    },
    update({ t, dt }) {
      if (sailing) sailing = Math.min(1, sailing + dt * 0.085);
      const turn = smooth(0, 0.3, sailing);
      const k = smooth(0.08, 1, sailing);
      boat.position.set(
        base.x + Math.sin(t * 0.17) * 0.25 + turn * 3.6,
        -0.13 + Math.sin(t * 0.9) * 0.035,
        base.z + Math.cos(t * 0.13) * 0.2 - k * 44,
      );
      boat.rotation.set(Math.sin(t * 0.8) * 0.045, base.ry + Math.sin(t * 0.2) * 0.12 + turn * (Math.PI / 2 - 0.35 - base.ry), Math.sin(t * 0.63 + 1) * 0.04);
      boat.scale.setScalar(base.s);
    },
  };
}
