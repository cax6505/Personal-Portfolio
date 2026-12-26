import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide,
  DynamicDrawUsage, FrontSide, BackSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, Object3D, PlaneGeometry, Points, Quaternion, ShaderMaterial,
  SphereGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COMMON, U } from "./glsl";
import { clamp, mix, rng, smooth } from "./noise";
import { makeRockMaterial, rockGeometry } from "./environment";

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
// DraftForge: ten bidders circle one cricket ball. One bid lands at a time.
// ---------------------------------------------------------------------------
interface Bid {
  from: number;
  t: number;
  waiting: boolean;
}

export function makeBall(): Monument {
  const group = new Group();
  const R = 1.72;
  const hub = new Group();
  group.add(hub);

  const uniforms = { ...U, uHit: { value: 0 } };
  const ball = new Mesh(
    new SphereGeometry(R, 96, 72),
    new ShaderMaterial({
      uniforms,
      vertexShader: LIT_VERT,
      fragmentShader: `${COMMON}
        varying vec3 vW,vN,vP,vL; uniform float uHit;
        const float TAU=6.2831853;
        // height field: raised seam, six rows of stitches, fine leather grain
        vec2 seam(vec3 p){
          float a=atan(p.z,p.x)/TAU; float y=p.y; float h=0., s=0.;
          h+=smoothstep(.15,.105,abs(y))*.35;
          h-=smoothstep(.012,.0,abs(y))*.5;
          for(int i=0;i<3;i++){
            float row=.032+float(i)*.038; float side=sign(y);
            float ay=(abs(y)-row)/.017;
            float u=fract(a*94.+float(i)*.5+ay*.2*side)-.5;
            float d=length(vec2(u*2.1,ay*.82));
            float st=smoothstep(1.,.45,d); s=max(s,st); h+=st*.9;
          }
          // quarter seam on the lacquered half
          float q=smoothstep(.012,.0,abs(p.x))*step(.16,abs(p.y)); h-=q*.35;
          h+=(vnoise3(p*42.)-.5)*.1+(vnoise3(p*12.)-.5)*.12;
          return vec2(h,s);
        }
        void main(){
          vec3 p=normalize(vP), n=normalize(vL);
          vec2 s0=seam(p); float e=.006;
          vec3 t1=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0))), t2=cross(n,t1);
          float hx=seam(normalize(p+t1*e)).x-s0.x, hy=seam(normalize(p+t2*e)).x-s0.x;
          vec3 bump=(t1*hx+t2*hy)/e*.03;
          vec3 N=normalize(vN);
          // rotate the bump with the ball: world tangents
          vec3 T1=normalize(cross(N,abs(N.y)<.9?vec3(0,1,0):vec3(1,0,0)));
          N=normalize(N-(T1*dot(bump,t1)+cross(N,T1)*dot(bump,t2)));
          vec3 V=normalize(cameraPosition-vW);
          float worn=smoothstep(.35,.75,vnoise3(p*2.3+4.)*.7+vnoise3(p*8.)*.4)*step(0.,p.y);
          vec3 leather=mix(vec3(.42,.012,.018),vec3(.3,.045,.035),worn);
          vec3 alb=mix(leather,vec3(.86,.78,.62),s0.y);
          vec3 c=lit(alb,N,V,mix(90.,24.,worn),mix(.9,.2,max(worn,s0.y)));
          // four floodlights, always slightly in front of the ball
          for(int i=0;i<4;i++){
            float fi=float(i); vec3 L=normalize(vec3((fi-1.5)*.62,.62,.55));
            vec3 vr=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]));
            vec3 vf=normalize(cross(vr,vec3(0,1,0)));
            L=normalize(vr*L.x+vec3(0,L.y,0)+vf*L.z);
            vec3 H=normalize(L+V);
            c+=alb*max(dot(N,L),0.)*vec3(1.,.93,.82)*.42;
            c+=vec3(1.,.95,.86)*pow(max(dot(N,H),0.),mix(260.,40.,worn))*mix(1.5,.12,max(worn,s0.y));
          }
          float F=pow(1.-max(dot(N,V),0.),4.);
          c+=skyLite(reflect(-V,N))*F*.55*(1.-worn*.6);
          c+=vec3(1.,.62,.22)*uHit*(.12+F*.9);
          gl_FragColor=vec4(applyFog(c,vW),1.);
        }`,
    }),
  );
  ball.rotation.set(0.5, 0, 0.42);
  hub.add(ball);

  // Ten franchise beacons
  const N = 10;
  const RING = 3.15;
  const beacons = Array.from({ length: N }, (_, i) => (i / N) * Math.PI * 2);
  const tint = ["#ffd75e", "#4fa8ff", "#ff6b4a", "#c78bff", "#ff9d3c", "#58d6c1", "#ff5f8a", "#8fd14f", "#ffe9b8", "#6fc3ff"].map((h) => new Color(h));
  const TRAIL = 16;
  const MAX = 14;
  const glow = glowPoints(N + MAX * TRAIL + 1);
  hub.add(glow.points);
  const ringMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { ...U, uV: { value: 1 } },
    vertexShader: `varying vec2 vQ; void main(){ vQ=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vQ; uniform float uV; void main(){ float r=length(vQ); float a=smoothstep(.02,.0,abs(r-${RING.toFixed(2)}))*.5; gl_FragColor=vec4(vec3(1.,.78,.45)*a*uV,1.); }`,
  });
  const ring = new Mesh(new PlaneGeometry(RING * 2.2, RING * 2.2), ringMat);
  const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2 + 0.3);
  ring.quaternion.copy(tilt);
  hub.add(ring);

  // Floodlight towers
  const towers = new Group();
  const poleGeo: BufferGeometry[] = [];
  const headGeo: BufferGeometry[] = [];
  const coneGeo: BufferGeometry[] = [];
  const m = new Matrix4();
  const spots = [[-17, -17, 9.4], [17.5, -18, 9.8], [-10.5, -30, 10.6], [11.5, -31, 10.8]];
  for (const [x, z, h] of spots) {
    for (const dx of [-0.22, 0.22]) {
      const g = new CylinderGeometry(0.05, 0.09, h + 1, 6);
      g.translate(x + dx, h / 2 - 0.5, z);
      poleGeo.push(g);
    }
    for (let i = 0; i < 9; i++) {
      const g = new BoxGeometry(0.62, 0.035, 0.035);
      g.applyMatrix4(m.makeRotationZ(i % 2 ? 0.75 : -0.75));
      g.translate(x, 0.6 + (i * h) / 9.6, z);
      poleGeo.push(g);
    }
    const back = new BoxGeometry(2.5, 1.75, 0.12);
    const yaw = Math.atan2(-x, -z + 2);
    const face = new PlaneGeometry(2.36, 1.62);
    face.translate(0, 0, 0.08);
    for (const g of [back, face]) {
      g.applyMatrix4(m.makeRotationX(0.22));
      g.applyMatrix4(m.makeRotationY(yaw));
      g.translate(x, h + 0.7, z);
    }
    poleGeo.push(back);
    headGeo.push(face);
    const cone = new CylinderGeometry(0.9, 4.6, 19, 28, 1, true);
    cone.translate(0, -9.5, 0);
    const dir = new Vector3(-x, 5.2 - h - 0.7, -z).normalize();
    cone.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), dir));
    cone.translate(x, h + 0.7, z);
    coneGeo.push(cone);
  }
  const steel = new ShaderMaterial({
    uniforms: U,
    vertexShader: LIT_VERT,
    fragmentShader: `${COMMON} varying vec3 vW,vN,vP,vL; void main(){ vec3 V=normalize(cameraPosition-vW); gl_FragColor=vec4(applyFog(lit(vec3(.05,.055,.08),normalize(vN),V,30.,.4),vW),1.); }`,
  });
  towers.add(new Mesh(mergeGeometries(poleGeo), steel));
  const power = { value: 1 };
  towers.add(
    new Mesh(
      mergeGeometries(headGeo),
      new ShaderMaterial({
        uniforms: { ...U, uPower: power },
        vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `varying vec2 vUv; uniform float uPower; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
          void main(){ vec2 g=vUv*vec2(7.,5.); vec2 id=floor(g); float d=length(fract(g)-.5); float on=smoothstep(h(id)*.8,h(id)*.8+.2,uPower);
          float l=smoothstep(.44,.2,d); gl_FragColor=vec4(mix(vec3(.03,.03,.05),vec3(3.6,3.3,2.8),l*on),1.); }`,
      }),
    ),
  );
  const cones = new Mesh(
    mergeGeometries(coneGeo),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { ...U, uPower: power },
      vertexShader: `varying vec2 vUv; varying vec3 vW,vN; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${COMMON} varying vec2 vUv; varying vec3 vW,vN; uniform float uPower;
        void main(){ vec3 V=normalize(cameraPosition-vW); float e=pow(abs(dot(normalize(vN),V)),1.7); float n=.65+.35*vnoise(vW.xy*.6+uTime*.2);
        gl_FragColor=vec4(vec3(1.,.86,.66)*e*pow(clamp(vUv.y,0.,1.),2.2)*.13*n*uPower,1.); }`,
    }),
  );
  cones.renderOrder = 4;
  towers.add(cones);
  group.add(towers);

  const bids: Bid[] = [];
  let lock = 0;
  let hit = 0;
  let next = 1.2;
  let spin = 0;
  const flash = new Float32Array(N);
  const P0 = new Vector3();
  const P1 = new Vector3();
  const P = new Vector3();
  const beacon = (i: number, out: Vector3) =>
    out.set(Math.cos(beacons[i] + spin) * RING, Math.sin(beacons[i] + spin) * RING, 0).applyQuaternion(tilt);
  const pathPoint = (b: Bid, t: number, out: Vector3) => {
    beacon(b.from, P0);
    P1.copy(P0).multiplyScalar(1.05);
    P1.y += 1.5;
    const a = beacons[b.from] + spin + 0.7;
    P1.x += Math.cos(a) * 0.9;
    const u = 1 - t;
    return out.set(
      u * u * P0.x + 2 * u * t * P1.x,
      u * u * P0.y + 2 * u * t * P1.y,
      u * u * P0.z + 2 * u * t * P1.z,
    );
  };

  return {
    group,
    focus: new Vector3(0, 5.2, 0),
    radius: 2.2,
    fit(h, vw, narrow) {
      const s = narrow ? Math.min(0.78, vw / 8.2) : 1;
      hub.scale.setScalar(s);
      hub.position.set(0, h + (narrow ? 2.5 : 1.95), -0.6);
      this.focus.set(0, hub.position.y, 0);
      this.radius = R * s * 1.2;
    },
    act() {
      for (let i = 0; i < N; i++) if (bids.length < MAX) bids.push({ from: i, t: -Math.random() * 0.12, waiting: false });
      return "Ten bids at once. Watch them queue.";
    },
    update({ t, dt, v, px }) {
      spin += dt * 0.13;
      ball.rotateY(dt * 0.22);
      power.value = smooth(0.35, 1, v);
      ringMat.uniforms.uV.value = v;
      hub.position.y += Math.sin(t * 0.8) * 0.0012;
      if (v > 0.8 && (next -= dt) < 0) {
        next = 0.7 + Math.random() * 1.3;
        if (bids.length < 4) bids.push({ from: Math.floor(Math.random() * N), t: 0, waiting: false });
      }
      lock = Math.max(0, lock - dt);
      hit = Math.max(0, hit - dt * 3.2);
      const HOLD = 0.42; // where a bid waits for the row lock
      for (let i = bids.length - 1; i >= 0; i--) {
        const b = bids[i];
        const inside = b.t >= HOLD;
        if (!inside) {
          b.t = Math.min(HOLD, b.t + dt * 0.5);
          if (b.t < 0.03 && b.t > 0) flash[b.from] = 1;
        }
        if (b.t >= HOLD) {
          if (!b.waiting && !(b as Bid & { go?: boolean }).go) b.waiting = true;
          if (b.waiting && lock <= 0) {
            b.waiting = false;
            (b as Bid & { go?: boolean }).go = true;
            lock = 0.34;
          }
          if ((b as Bid & { go?: boolean }).go) b.t += dt * 1.25;
        }
        if (b.t > 0.72) {
          hit = 1;
          bids.splice(i, 1);
        }
      }
      uniforms.uHit.value = hit;
      const pa = glow.pos.array as Float32Array;
      const ca = glow.col.array as Float32Array;
      let k = 0;
      for (let i = 0; i < N; i++, k++) {
        beacon(i, P);
        flash[i] = Math.max(0, flash[i] - dt * 1.6);
        pa.set([P.x, P.y, P.z], k * 3);
        const c = tint[i];
        const g = (0.65 + flash[i] * 1.6) * v;
        ca.set([c.r * g, c.g * g, c.b * g, 0.62 + flash[i] * 0.8], k * 4);
      }
      for (let i = 0; i < MAX; i++) {
        const b = bids[i];
        for (let j = 0; j < TRAIL; j++, k++) {
          if (!b || b.t <= 0) {
            ca[k * 4] = ca[k * 4 + 1] = ca[k * 4 + 2] = ca[k * 4 + 3] = 0;
            continue;
          }
          const wob = b.waiting ? Math.sin(t * 9 + b.from) * 0.006 : 0;
          pathPoint(b, clamp(b.t + wob - j * 0.012, 0, 1), P);
          pa.set([P.x, P.y, P.z], k * 3);
          const f = Math.pow(1 - j / TRAIL, 1.8) * v;
          const c = tint[b.from];
          ca.set([(c.r + 0.25) * f, (c.g + 0.25) * f, (c.b + 0.2) * f, (j ? 0.34 : 0.6) * (1 - (j / TRAIL) * 0.6)], k * 4);
        }
      }
      pa.set([0, 0, 0], k * 3);
      ca.set([0, 0, 0, 0], k * 4);
      glow.pos.needsUpdate = glow.col.needsUpdate = true;
      glow.mat.uniforms.uPx.value = px * hub.scale.x;
    },
  };
}

// ---------------------------------------------------------------------------
// ModelRoute: one beam in, eight intents across the fan, three providers out.
// ---------------------------------------------------------------------------
export const PROVIDERS = ["Groq", "Gemini", "Ollama"] as const;

export function makePrism(): Monument {
  const group = new Group();
  const hub = new Group();
  group.add(hub);
  const R = 2.15;
  const DEPTH = 2.1;
  const prismGeo = new CylinderGeometry(R, R, DEPTH, 3, 1).toNonIndexed();
  prismGeo.rotateX(Math.PI / 2);
  prismGeo.rotateZ(Math.PI); // one corner up
  prismGeo.computeVertexNormals();
  const glass = (side: typeof FrontSide | typeof BackSide) =>
    new ShaderMaterial({
      side,
      transparent: true,
      depthWrite: side === FrontSide,
      uniforms: U,
      vertexShader: LIT_VERT,
      fragmentShader: `${COMMON}
        varying vec3 vW,vN,vP,vL;
        vec3 env(vec3 d){ vec3 c=skyLite(vec3(d.x,abs(d.y),d.z))*(d.y<0.?.45:1.);
          float b=smoothstep(.25,.0,abs(fract(d.x*1.7+d.y*2.3)-.5))*.12; return c*1.15+b*uSunCol*uSunPow; }
        void main(){
          vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.); vec3 V=normalize(cameraPosition-vW);
          N=normalize(N+(vnoise3(vP*2.2)-.5)*.05);
          float c=max(dot(N,V),0.); float F=.06+.94*pow(1.-c,4.);
          vec3 rf=vec3(env(refract(-V,N,.70)).r,env(refract(-V,N,.66)).g,env(refract(-V,N,.62)).b);
          vec3 rl=env(reflect(-V,N));
          float irid=dot(N,V)*3.+vP.y*.8+vP.x*.5;
          vec3 disp=.5+.5*cos(6.283*(irid+vec3(0.,.33,.67)));
          float r2=abs(vP.y+${(R / 2).toFixed(3)})/${(R * 1.5).toFixed(3)};
          vec3 col=rf*.75+rl*F*1.4+disp*(.035+.16*pow(1.-c,2.));
          col+=vec3(.75,.95,1.)*pow(max(dot(reflect(-V,N),uSunDir),0.),60.)*uSunPow*2.;
          col+=vec3(.1,.22,.25)*(1.-r2)*.5;
          gl_FragColor=vec4(col, ${side === FrontSide ? ".42+F*.45" : ".6"});
        }`,
    });
  const back = new Mesh(prismGeo, glass(BackSide));
  const front = new Mesh(prismGeo, glass(FrontSide));
  back.renderOrder = 1;
  front.renderOrder = 3;
  const body = new Group();
  body.add(back, front);
  // Polished edges
  const corners = [90, 210, 330].map((d) => new Vector3(Math.cos((d * Math.PI) / 180) * R, Math.sin((d * Math.PI) / 180) * R, 0));
  const edges: BufferGeometry[] = [];
  const rod = (a: Vector3, b: Vector3) => {
    const g = new CylinderGeometry(0.018, 0.018, a.distanceTo(b), 6);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    const mid = a.clone().add(b).multiplyScalar(0.5);
    g.translate(mid.x, mid.y, mid.z);
    edges.push(g);
  };
  const z = new Vector3(0, 0, DEPTH / 2);
  for (let i = 0; i < 3; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 3];
    rod(a.clone().add(z), b.clone().add(z));
    rod(a.clone().sub(z), b.clone().sub(z));
    rod(a.clone().add(z), a.clone().sub(z));
  }
  const edgeMesh = new Mesh(
    mergeGeometries(edges),
    new ShaderMaterial({
      uniforms: U,
      vertexShader: LIT_VERT,
      fragmentShader: `${COMMON} varying vec3 vW,vN,vP,vL; void main(){ float s=.5+.5*sin(vP.x*3.+vP.y*4.-uTime*1.2); gl_FragColor=vec4(vec3(.55,.92,1.)*(.55+.9*s*s),1.); }`,
    }),
  );
  edgeMesh.renderOrder = 4;
  body.add(edgeMesh);
  hub.add(body);

  // Beams
  const beamMat = (color: string, spectrum = false) =>
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { ...U, uCol: { value: new Color(color) }, uOn: { value: 1 }, uV: { value: 1 }, uSpeed: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: spectrum
        ? `varying vec2 vUv; uniform float uV,uTime; void main(){
            float k=vUv.y; float band=floor(k*8.)/7.; vec3 c=.5+.5*cos(6.283*(band*.78+vec3(.0,.36,.68)));
            float gap=smoothstep(.0,.08,fract(k*8.))*smoothstep(1.,.92,fract(k*8.));
            float puls=.75+.25*sin(uTime*2.+band*19.);
            gl_FragColor=vec4(c*gap*puls*pow(clamp(1.-vUv.x,0.,1.),1.6)*.22*uV,1.); }`
        : `varying vec2 vUv; uniform vec3 uCol; uniform float uOn,uV,uTime,uSpeed; void main(){
            float y=abs(vUv.y-.5)*2.; float core=smoothstep(.13,.0,y), halo=pow(max(0.,1.-y),3.4);
            float grow=smoothstep(vUv.x-.02,vUv.x+.02,uV*1.05);
            float p=fract(vUv.x*4.-uTime*uSpeed); float pulse=smoothstep(.82,.98,p)*smoothstep(1.,.985,p);
            vec3 c=uCol*(core*1.5+halo*.42)+vec3(1.)*core*.5+(uCol+.4)*pulse*smoothstep(.34,.0,y)*2.2;
            gl_FragColor=vec4(c*uOn*grow*smoothstep(1.,.75,vUv.x),1.); }`,
    });
  const beam = (a: Vector3, b: Vector3, w: number, mat: ShaderMaterial) => {
    const g = new PlaneGeometry(a.distanceTo(b), w, 60, 1);
    g.translate(a.distanceTo(b) / 2, 0, 0);
    const me = new Mesh(g, mat);
    me.position.copy(a);
    me.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
    me.renderOrder = 2;
    me.frustumCulled = false;
    return me;
  };
  const entry = new Vector3(-0.95, 0.28, 0);
  const exit = new Vector3(0.92, 0.32, 0);
  const inMat = beamMat("#eafcff");
  hub.add(beam(new Vector3(-17, -2.6, -3), entry, 0.62, inMat));
  // Inside the glass: the light opens up
  const inner = new BufferGeometry();
  inner.setAttribute("position", new BufferAttribute(new Float32Array([entry.x, entry.y, 0, exit.x - 0.08, exit.y + 0.26, 0, exit.x + 0.2, exit.y - 0.28, 0]), 3));
  inner.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0.5, 0.25, 1, 0.25, 0]), 2));
  const specMat = beamMat("#ffffff", true);
  const innerMesh = new Mesh(inner, specMat);
  innerMesh.renderOrder = 2;
  hub.add(innerMesh);
  const L = 17;
  const angles = [-0.02, -0.17, -0.32];
  const fan = new BufferGeometry();
  const top = 0.09;
  const bot = -0.44;
  fan.setAttribute(
    "position",
    new BufferAttribute(
      new Float32Array([
        exit.x, exit.y + 0.2, 0.01, exit.x + 0.12, exit.y - 0.24, 0.01,
        exit.x + Math.cos(top) * L, exit.y + Math.sin(top) * L, 0.01,
        exit.x + Math.cos(bot) * L, exit.y + Math.sin(bot) * L, 0.01,
      ]),
      3,
    ),
  );
  fan.setAttribute("uv", new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 1, 1, 0]), 2));
  fan.setIndex([0, 1, 2, 1, 3, 2]);
  const fanMesh = new Mesh(fan, specMat);
  fanMesh.renderOrder = 2;
  fanMesh.frustumCulled = false;
  hub.add(fanMesh);
  const outs = ["#ff7a45", "#43e0b0", "#5c9dff"].map((c, i) => {
    const mat = beamMat(c);
    const a = angles[i];
    const o = new Vector3(exit.x + (1 - i) * -0.04, exit.y + 0.12 - i * 0.14, 0.02);
    hub.add(beam(o, new Vector3(o.x + Math.cos(a) * L, o.y + Math.sin(a) * L, 0.02), 0.5, mat));
    return mat;
  });
  const health = [1, 1, 1];
  const down = [0, 0, 0];
  let trip = 0;

  return {
    group,
    focus: new Vector3(0, 5.4, 0),
    radius: 2.2,
    fit(h, vw, narrow) {
      const s = narrow ? 0.62 : 0.86;
      hub.scale.setScalar(s);
      hub.position.set(narrow ? 0 : -0.4, h + (narrow ? 2.2 : 1.62), -0.4);
      this.focus.set(hub.position.x, hub.position.y, 0);
      this.radius = R * s;
    },
    act() {
      const i = trip++ % 3;
      down[i] = 5;
      const to = PROVIDERS[(i + 1) % 3];
      return `${PROVIDERS[i]} is down. Circuit open, traffic moves to ${to}.`;
    },
    update({ t, dt, v }) {
      body.rotation.y = Math.sin(t * 0.25) * 0.42 + 0.28;
      body.rotation.x = Math.sin(t * 0.19) * 0.05;
      let lost = 0;
      for (let i = 0; i < 3; i++) {
        down[i] = Math.max(0, down[i] - dt);
        // the last stretch is the half-open probe: it flickers before it comes back
        const probing = down[i] > 0 && down[i] < 1.3;
        const want = down[i] > 0 ? (probing && Math.sin(t * 34) > 0.35 ? 0.4 : 0) : 1;
        health[i] = mix(health[i], want, 1 - Math.exp(-dt * (want ? 9 : 22)));
        lost += 1 - health[i];
      }
      const on = smooth(0.45, 1, v);
      inMat.uniforms.uV.value = smooth(0.3, 0.75, v);
      specMat.uniforms.uV.value = on;
      outs.forEach((mat, i) => {
        mat.uniforms.uV.value = on;
        mat.uniforms.uOn.value = health[i] * (0.85 + lost * 0.55);
        mat.uniforms.uSpeed.value = 0.55 + i * 0.13;
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Predictive Sales: a random forest. Three leaves in every hundred are gold.
// ---------------------------------------------------------------------------
export function makeTree(ridge: { value: Color }, leaves: number): Monument {
  const group = new Group();
  const r = rng(42);
  const branches: BufferGeometry[] = [];
  const tips: { p: Vector3; d: Vector3 }[] = [];
  const up = new Vector3(0, 1, 0);

  const grow = (p: Vector3, dir: Vector3, len: number, rad: number, depth: number) => {
    const SEG = depth < 2 ? 5 : 3;
    let a = p.clone();
    const d = dir.clone();
    for (let i = 0; i < SEG; i++) {
      const bend = depth === 0 ? 0.09 : 0.2;
      d.x += (r() - 0.5) * bend;
      d.z += (r() - 0.5) * bend;
      d.y += depth > 1 ? 0.015 : 0.05;
      d.normalize();
      const b = a.clone().addScaledVector(d, len / SEG);
      const r0 = rad * (1 - (i / SEG) * 0.32);
      const r1 = rad * (1 - ((i + 1) / SEG) * 0.32);
      const g = new CylinderGeometry(r1, r0, (len / SEG) * 1.04, depth < 3 ? 9 : 5, 1, true);
      g.applyQuaternion(new Quaternion().setFromUnitVectors(up, d));
      const m = a.clone().add(b).multiplyScalar(0.5);
      g.translate(m.x, m.y, m.z);
      branches.push(g);
      if (depth >= 5) tips.push({ p: b.clone(), d: d.clone() });
      a = b;
    }
    if (depth >= 8) return;
    // every split is binary, like the trees in the model
    const axis = new Vector3(r() - 0.5, (r() - 0.5) * 0.3, r() - 0.5).cross(d).normalize();
    const spread = depth === 0 ? 0.62 : 0.42 + r() * 0.28;
    for (const s of [1, -1]) {
      const nd = d.clone().applyAxisAngle(axis, s * spread * (0.75 + r() * 0.5));
      nd.y = nd.y * 0.86 + 0.04;
      nd.x *= 1.12;
      grow(a, nd.normalize(), (depth ? len * (0.76 + r() * 0.12) : 2.35), rad * 0.66, depth + 1);
    }
  };
  grow(new Vector3(0, -0.6, 0), new Vector3(0.03, 1, 0).normalize(), 5, 0.42, 0);

  const barkMat = new ShaderMaterial({
    uniforms: U,
    vertexShader: LIT_VERT,
    fragmentShader: `${COMMON} varying vec3 vW,vN,vP,vL; void main(){ vec3 V=normalize(cameraPosition-vW); vec3 N=normalize(vN);
      float n=vnoise3(vP*vec3(16.,2.5,16.)); N=normalize(N+(n-.5)*.7);
      gl_FragColor=vec4(applyFog(lit(vec3(.085,.045,.04)*(.6+n),N,V,14.,.08),vW),1.); }`,
  });
  const barkGeo = mergeGeometries(branches);
  branches.forEach((g) => g.dispose());

  const leafBase = new BufferGeometry();
  leafBase.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0, 0.42, 0.45, 0.1, 0, 1, -0.08, -0.42, 0.45, 0.1]), 3));
  leafBase.setIndex([0, 1, 2, 0, 2, 3]);
  const aP = new Float32Array(leaves * 4);
  const aQ = new Float32Array(leaves * 4);
  const q = new Quaternion();
  const o = new Object3D();
  for (let i = 0; i < leaves; i++) {
    const tip = tips[Math.floor(r() * tips.length)];
    const spread = 0.34;
    aP.set([
      tip.p.x + (r() + r() - 1) * spread, tip.p.y + (r() + r() - 1) * spread * 0.8, tip.p.z + (r() + r() - 1) * spread, i % 100 < 3 ? 1 : 0,
    ], i * 4);
    o.rotation.set(r() * 6.28, r() * 6.28, r() * 6.28);
    q.copy(o.quaternion);
    aQ.set([q.x, q.y, q.z, q.w], i * 4);
  }
  const leafGeo = new InstancedBufferGeometry();
  leafGeo.index = leafBase.index;
  leafGeo.setAttribute("position", leafBase.getAttribute("position"));
  leafGeo.setAttribute("aP", new InstancedBufferAttribute(aP, 4));
  leafGeo.setAttribute("aQ", new InstancedBufferAttribute(aQ, 4));
  leafGeo.instanceCount = leaves;
  const fall = { value: 0 };
  const gust = { value: 0 };
  const leafMat = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { ...U, uFall: fall, uGust: gust },
    vertexShader: `${COMMON}
      attribute vec4 aP,aQ; uniform float uFall,uGust; varying vec3 vW,vN; varying float vG,vR;
      vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
      void main(){
        float id=hash21(aP.xz*17.3+aP.y); vG=aP.w; vR=id;
        float size=mix(.2+.12*id,.3,aP.w);
        vec3 c=aP.xyz; float k=length(c.xz)*.12+c.y*.03;
        float wind=vnoise(c.xz*.5+uTime*vec2(.8,.3));
        c+=vec3(.9,.25,.35)*(wind-.4)*k*(1.+uGust*2.6);
        vec4 q=normalize(aQ+vec4(sin(uTime*2.2+id*30.),cos(uTime*1.9+id*22.),0.,0.)*(.09+.2*uGust));
        float f=clamp(uFall*1.7-id*.7,0.,1.)*(1.-aP.w);
        float drop=f*f*(c.y+1.5);
        c.y-=drop; c.x+=f*(2.4+sin(f*9.+id*20.)*.8); c.z+=sin(f*7.+id*50.)*.7;
        size*=smoothstep(1.,.9,f)*(1.+aP.w*uFall*.25);
        vec3 p=c+rot(q,(position-vec3(0.,.5,0.))*size);
        vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*rot(q,vec3(0.,.2,1.)));
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `${COMMON}
      varying vec3 vW,vN; varying float vG,vR; uniform float uFall;
      void main(){
        vec3 V=normalize(cameraPosition-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N;
        vec3 alb=mix(vec3(.05,.1,.075),vec3(.2,.17,.1),vR);
        alb=mix(alb,vec3(.3,.09,.06),step(.84,vR)*.7);
        float through=pow(max(dot(-V,uSunDir),0.),2.5);
        vec3 c=alb*(.32+uAmb*.4)+alb*uSunCol*uSunPow*uKey*(max(dot(N,uSunDir),0.)*.5+through*.85);
        vec3 gold=vec3(2.3,.95,.12)*(1.+.45*sin(uTime*1.6+vR*40.))*(1.+uFall*.12);
        c=mix(c,gold,vG);
        gl_FragColor=vec4(mix(applyFog(c,vW),c,vG*.8),1.);
      }`,
  });

  const hero = new Group();
  const bark = new Mesh(barkGeo, barkMat);
  const leafMesh = new Mesh(leafGeo, leafMat);
  leafMesh.frustumCulled = false;
  hero.add(bark, leafMesh);
  group.add(hero);

  // The rest of the forest, further out in the haze
  const rockMat = makeRockMaterial(ridge);
  const far = new InstancedBufferGeometry();
  far.index = leafBase.index;
  far.setAttribute("position", leafBase.getAttribute("position"));
  far.setAttribute("aP", leafGeo.getAttribute("aP"));
  far.setAttribute("aQ", leafGeo.getAttribute("aQ"));
  far.instanceCount = Math.floor(leaves * 0.32);
  const islands: BufferGeometry[] = [];
  const island = (x: number, z: number, s: number, seed: number) => {
    const g = rockGeometry(seed, 5);
    g.scale(s * 1.9, s * 0.42, s * 1.3);
    g.translate(x, -0.12, z);
    islands.push(g);
  };
  for (const [x, zz, s, ry] of [[-13, -17, 0.8, 1], [12.5, -19, 0.9, 2.2], [-5.5, -27, 0.85, 3.1], [20, -30, 1, 4.4], [-23, -29, 1.05, 5.2], [6.5, -36, 1, 0.4]]) {
    const g = new Group();
    const lm = new Mesh(far, leafMat);
    lm.frustumCulled = false;
    lm.scale.setScalar(1);
    g.add(new Mesh(barkGeo, barkMat), lm);
    g.position.set(x, 0, zz);
    g.scale.setScalar(s);
    g.rotation.y = ry;
    group.add(g);
    island(x, zz, s, x);
  }
  const heroIsland = new Mesh(rockGeometry(3.3, 6), rockMat);
  heroIsland.scale.set(1.5, 0.34, 1.0);
  heroIsland.position.y = -0.1;
  hero.add(heroIsland);
  group.add(new Mesh(mergeGeometries(islands), rockMat));

  let hold = 0;
  let target = 0;
  return {
    group,
    focus: new Vector3(0, 5.2, 0),
    radius: 2.8,
    fit(h, vw, narrow) {
      const s = narrow ? 0.5 : 0.51;
      hero.scale.setScalar(s);
      // The trunk grows through the gap between the two words
      hero.position.set(narrow ? 0.4 : 2.15, 0, narrow ? -1.6 : -0.9);
      this.focus.set(hero.position.x, 8.4 * s, 0);
      this.radius = 3.6 * s;
    },
    act() {
      target = 1;
      hold = 5.5;
      return "97 of every 100 fall away. What stays is who comes back.";
    },
    update({ dt }) {
      if (hold > 0 && (hold -= dt) <= 0) target = 0;
      const rate = target ? 0.42 : 0.6;
      const d = target - fall.value;
      fall.value += Math.sign(d) * Math.min(Math.abs(d), dt * rate);
      gust.value = mix(gust.value, target && fall.value < 0.8 ? 1 : 0, 1 - Math.exp(-dt * 2));
    },
  };
}

// ---------------------------------------------------------------------------
// SaveSpace: a disk made of blocks. Each colour is a file.
// ---------------------------------------------------------------------------
export const STRATEGIES = ["Contiguous", "Linked", "Indexed"] as const;

export function makeDisk(): Monument {
  const group = new Group();
  const hub = new Group();
  group.add(hub);
  const spin = new Group();
  hub.add(spin);
  const files = ["#f04a24", "#ffc02e", "#11a37f", "#1c6fe0", "#f58fb0", "#7a4be0", "#12b5cf", "#ff8a3d"].map((h) => new Color(h));
  const free = new Color("#a9c4cc");
  const PLATTERS = 3;
  const RINGS = 9;
  const R0 = 0.95;
  const DR = 0.255;
  const slots: { r: number; a: number; w: number; p: number; ring: number }[] = [];
  for (let p = 0; p < PLATTERS; p++)
    for (let j = 0; j < RINGS; j++) {
      const rad = R0 + j * DR;
      const n = Math.round((Math.PI * 2 * rad) / 0.27);
      for (let i = 0; i < n; i++) slots.push({ r: rad, a: (i / n) * Math.PI * 2, w: (Math.PI * 2 * rad) / n, p, ring: j });
    }
  const N = slots.length;
  const perPlatter = N / PLATTERS;
  const box = new BoxGeometry(1, 1, 1);
  const mat = new ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vW,vN,vC,vP; void main(){ vP=position; vC=instanceColor; mat4 m=modelMatrix*instanceMatrix; vec4 w=m*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(m)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)))); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON} varying vec3 vW,vN,vC,vP; void main(){ vec3 V=normalize(cameraPosition-vW),N=normalize(vN);
      float ed=max(max(min(abs(vP.x),abs(vP.y)),min(abs(vP.y),abs(vP.z))),min(abs(vP.x),abs(vP.z))); float bev=smoothstep(.43,.5,ed);
      vec3 c=lit(vC*(.72+.28*(vP.y+.5)),N,V,60.,.35); c+=bev*.12*(vC+.3);
      c+=skyLite(reflect(-V,N))*pow(1.-max(dot(N,V),0.),4.)*.4;
      gl_FragColor=vec4(applyFog(c,vW),1.); }`,
  });
  const mesh = new InstancedMesh(box, mat, N);
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  spin.add(mesh);

  const metal = new ShaderMaterial({
    side: DoubleSide,
    uniforms: U,
    vertexShader: LIT_VERT,
    fragmentShader: `${COMMON} varying vec3 vW,vN,vP,vL; void main(){ vec3 V=normalize(cameraPosition-vW),N=normalize(vN); if(dot(N,V)<0.) N=-N;
      vec3 R=reflect(-V,N); vec3 c=skyLite(vec3(R.x,abs(R.y),R.z))*(R.y<0.?.35:.85)*vec3(.92,.96,1.)+.02;
      c+=uSunCol*pow(max(dot(R,uSunDir),0.),80.)*uSunPow*2.; gl_FragColor=vec4(applyFog(c,vW),1.); }`,
  });
  const GAP = 0.86;
  const spindle = mergeGeometries([
    new CylinderGeometry(0.42, 0.42, GAP * 2 + 0.95, 40).translate(0, 0, 0),
    new CylinderGeometry(0.62, 0.62, 0.12, 40).translate(0, GAP + 0.3, 0),
    new CylinderGeometry(0.2, 0.2, 0.2, 24).translate(0, GAP + 0.42, 0),
  ]);
  spin.add(new Mesh(spindle, metal));
  // Read/write arms
  const arm = new Group();
  const armParts: BufferGeometry[] = [new CylinderGeometry(0.2, 0.2, GAP * 2 + 0.8, 32)];
  for (let p = 0; p < PLATTERS; p++) {
    const y = (p - 1) * GAP + 0.36;
    const g = new BoxGeometry(2.9, 0.05, 0.26, 1, 1, 1);
    const pos = g.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < pos.count; i++) if (pos.getX(i) < 0) pos.setZ(i, pos.getZ(i) * 0.3);
    g.translate(-1.45, y, 0);
    armParts.push(g, new BoxGeometry(0.2, 0.09, 0.16).translate(-2.85, y - 0.03, 0));
  }
  arm.add(new Mesh(mergeGeometries(armParts), metal));
  arm.position.set(3.75, 0, 1.15);
  hub.add(arm);

  // Allocation state
  const owner = new Int8Array(N).fill(-1);
  const isIndex = new Uint8Array(N);
  const cur = new Float32Array(N * 3);
  const lift = new Float32Array(N);
  const delay = new Float32Array(N);
  const color = new Color();
  const o = new Object3D();
  let strategy = 0;
  const allocate = () => {
    const r = rng(100 + strategy * 7 + Math.floor(performance.now() / 1000));
    const next = new Int8Array(N).fill(-1);
    isIndex.fill(0);
    for (let p = 0; p < PLATTERS; p++) {
      const base = Math.round(p * perPlatter);
      const len = Math.round(perPlatter);
      const sizes = files.map(() => Math.floor(len * (0.05 + r() * 0.08)));
      if (strategy === 0) {
        let c = 0;
        files.forEach((_, f) => {
          c += Math.floor(r() * 5);
          for (let i = 0; i < sizes[f] && c < len; i++) next[base + c++] = f;
        });
      } else if (strategy === 1) {
        const order = Array.from({ length: len }, (_, i) => i);
        for (let i = len - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
        let c = 0;
        files.forEach((_, f) => {
          for (let i = 0; i < sizes[f]; i++) next[base + order[c++]] = f;
        });
      } else {
        files.forEach((_, f) => {
          let left = sizes[f];
          let at = Math.floor(r() * len);
          while (next[base + at] !== -1) at = (at + 1) % len;
          next[base + at] = f;
          isIndex[base + at] = 1;
          while (left > 0) {
            at = Math.floor(r() * len);
            const run = 2 + Math.floor(r() * 5);
            for (let i = 0; i < run && left > 0; i++) {
              const s = base + ((at + i) % len);
              if (next[s] === -1) {
                next[s] = f;
                left--;
              }
            }
          }
        });
      }
    }
    for (let i = 0; i < N; i++) {
      owner[i] = next[i];
      delay[i] = slots[i].ring * 0.055 + (slots[i].a / 6.28) * 0.5 + slots[i].p * 0.12;
    }
  };
  allocate();
  for (let i = 0; i < N; i++) {
    const c = owner[i] < 0 ? free : files[owner[i]];
    cur.set([c.r, c.g, c.b], i * 3);
    delay[i] = 0;
    lift[i] = owner[i] < 0 ? 0 : 1;
  }

  return {
    group,
    focus: new Vector3(0, 5.2, 0),
    radius: 3,
    fit(h, vw, narrow) {
      const s = narrow ? 0.72 : 0.92;
      hub.scale.setScalar(s);
      hub.position.set(0, h + (narrow ? 2.3 : 2.2), -1.5);
      hub.rotation.set(0.56, 0, -0.12);
      this.focus.set(0, hub.position.y, 0);
      this.radius = 3.1 * s;
    },
    act() {
      strategy = (strategy + 1) % 3;
      allocate();
      return [
        "Contiguous: every file in one run. Fast to read, hard to grow.",
        "Linked: blocks anywhere, each pointing to the next.",
        "Indexed: one tall index block per file points to the rest.",
      ][strategy];
    },
    update({ t, dt }) {
      spin.rotation.y = t * 0.16;
      arm.rotation.y = -0.12 + Math.sin(t * 0.7) * 0.2 + Math.sin(t * 2.3) * 0.05;
      const arr = mesh.instanceColor!.array as Float32Array;
      const k = 1 - Math.exp(-dt * 7);
      for (let i = 0; i < N; i++) {
        const s = slots[i];
        let pop = 0;
        if (delay[i] > 0) delay[i] -= dt;
        else {
          color.copy(owner[i] < 0 ? free : files[owner[i]]);
          cur[i * 3] += (color.r - cur[i * 3]) * k;
          cur[i * 3 + 1] += (color.g - cur[i * 3 + 1]) * k;
          cur[i * 3 + 2] += (color.b - cur[i * 3 + 2]) * k;
          const want = owner[i] < 0 ? 0 : isIndex[i] ? 2.6 : 1;
          lift[i] += (want - lift[i]) * k * 0.7;
          pop = Math.abs(want - lift[i]);
        }
        arr[i * 3] = cur[i * 3];
        arr[i * 3 + 1] = cur[i * 3 + 1];
        arr[i * 3 + 2] = cur[i * 3 + 2];
        const h = 0.07 + lift[i] * 0.13 + pop * 0.18;
        o.position.set(Math.cos(s.a) * s.r, (s.p - 1) * GAP + h / 2, -Math.sin(s.a) * s.r);
        o.rotation.y = s.a;
        o.scale.set(DR * 0.86, h, s.w * 0.86);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    },
  };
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
      const cols = narrow ? 4 : 8;
      const air = narrow ? 24 : 23;
      for (let i = 0; i < n; i++) {
        if (i < air) {
          const row = Math.floor(i / cols);
          const rows = Math.ceil(air / cols);
          const inRow = Math.min(cols, air - row * cols);
          const fx = ((i % cols) + 0.5 + (row % 2 ? 0.22 : -0.22)) / inRow - 0.5 + (r() - 0.5) * 0.045;
          const depth = narrow ? -1 - r() * 3 : -0.5 - r() * 5;
          const spread = (CAMR - depth) / CAMR;
          const y0 = h + (narrow ? 1.15 : 0.98);
          const y1 = narrow ? 7.0 : 5.95;
          const y = mix(y0, y1, rows > 1 ? row / (rows - 1) : 0) + (r() - 0.5) * 0.5;
          pts.push([fx * vw * (narrow ? 0.92 : 0.94) * spread, 2.2 + (y - 2.2) * spread, depth, (narrow ? 0.66 : 0.92) * (0.84 + r() * 0.26) * spread]);
        } else {
          const j = i - air;
          const m = n - air;
          const z = 1.1 + (j % 3) * 0.85;
          const reach = (vw * (CAMR - z)) / CAMR / 2;
          // Wide screens: float to either side of the title. Narrow: a row in front of it.
          const left = Math.floor(m / 2);
          const x = narrow
            ? ((j + 0.5) / m - 0.5) * reach * 1.8
            : j < left ? -reach * (0.4 + (0.56 * (j + 0.5)) / left) : reach * (0.4 + (0.58 * (j - left + 0.5)) / (m - left));
          pts.push([x, narrow ? 0.36 : 0.42, narrow ? 5.4 + (j % 2) * 0.8 : z, narrow ? 0.5 : 0.72]);
        }
      }
      // Spread the groups through the scene instead of row by row
      const order = Array.from({ length: n }, (_, i) => (i * 11) % n);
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
