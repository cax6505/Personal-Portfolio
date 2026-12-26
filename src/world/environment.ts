import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group,
  IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh,
  Object3D, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { COMMON, U } from "./glsl";
import { NO_REFLECT } from "./kit";
import { clamp, fbm, noise2, ridged, rng, smooth } from "./noise";

export const STEP = Math.PI / 4; // one stop every 45 degrees: eight stops, one full circle
export const CAM_R = 15;


// ---------------------------------------------------------------------------
// Sky
// ---------------------------------------------------------------------------
export function makeSky() {
  const uniforms = {
    ...U,
    uCloud: { value: new Color() },
    uCloudAmt: { value: 0.5 },
    uStars: { value: 0 },
  };
  const mat = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `${COMMON}
      varying vec3 vD; uniform vec3 uCloud; uniform float uCloudAmt,uStars;
      void main(){
        vec3 d=normalize(vD);
        vec3 col=skyLite(d);
        float sd=dot(d,uSunDir);
        // stars
        if(uStars>.01 && d.y>0.){
          vec3 g=d*230.; vec3 id=floor(g); float h=hash31(id);
          float s=smoothstep(.988,1.,h)*smoothstep(.5,.0,length(fract(g)-.5));
          s*=.55+.45*sin(uTime*(1.+h*3.)+h*600.);
          float band=fbm(d.xz*3.+d.y*2.);
          col+=uStars*(s*2.2*smoothstep(0.,.25,d.y)+vec3(.35,.5,.6)*pow(band,4.)*.35);
        }
        // sun or moon disc
        float disc=smoothstep(cos(uSunSize),cos(uSunSize*.86),sd)*step(.001,uSunSize);
        col+=uSunCol*disc*(1.4+uSunPow);
        // two decks of cloud: high streaks and low banks
        if(d.y>-.02){
          float y=max(d.y,.0)+.09;
          vec2 p=d.xz/y;
          float n=fbm(p*vec2(.55,1.15)+vec2(uTime*.006,0.));
          float n2=fbm(p*1.9+n*1.4-vec2(uTime*.01,0.));
          float dens=smoothstep(1.-uCloudAmt, 1.28-uCloudAmt*.62, n*.72+n2*.42);
          vec2 flat2=normalize(d.xz);
          float bank=fbm(vec2(flat2.x*4.3+flat2.y*3.1+uTime*.004,d.y*15.+flat2.y*1.7));
          bank=smoothstep(.42,.72,bank)*smoothstep(.36,.06,d.y)*smoothstep(-.02,.05,d.y)*uCloudAmt*.75;
          float light=clamp(.5+.5*sd,0.,1.);
          vec3 cc=mix(mix(uZenith,uCloud,.45),uCloud,smoothstep(.25,.75,n2+light*.25));
          cc=mix(cc,uSunCol*1.05,clamp(uSunPow*pow(max(sd,0.),8.)*.6,0.,.8));
          float hz=smoothstep(.0,.16,d.y);
          col=mix(col,cc,dens*.78*hz);
          col=mix(col,mix(uHorizon,cc,.55),bank);
        }
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const mesh = new Mesh(new SphereGeometry(1, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

// ---------------------------------------------------------------------------
// Water: planar reflection, wind ripples, sun glitter, and rings from the pointer
// ---------------------------------------------------------------------------
export const RIPPLES = 12;
export function makeWater(w: number, h: number) {
  const reflector = new Reflector(new PlaneGeometry(420, 420), {
    textureWidth: w,
    textureHeight: h,
    clipBias: 0.002,
    multisample: 2,
    shader: {
      name: "Lake",
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        uDeep: { value: new Color() },
        uRipples: { value: Array.from({ length: RIPPLES }, () => new Vector3(0, 0, -100)) },
      },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
        void main(){ vUv=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${COMMON}
        uniform sampler2D tDiffuse; uniform vec3 uDeep; uniform vec3 uRipples[${RIPPLES}];
        varying vec4 vUv; varying vec3 vW;
        float wave(vec2 p){
          float t=uTime;
          return vnoise(p*vec2(.55,.9)+vec2(t*.22,t*.12))*.62
               + vnoise(p*vec2(1.5,2.3)-vec2(t*.3,-t*.24))*.27
               + vnoise(p*vec2(4.1,5.7)+vec2(-t*.5,t*.4))*.1;
        }
        void main(){
          vec3 toC=cameraPosition-vW; float dist=length(toC); vec3 V=toC/dist;
          vec2 p=vW.xz; float e=.05+dist*.004;
          float h0=wave(p);
          vec2 g=vec2(wave(p+vec2(e,0.))-h0, wave(p+vec2(0.,e))-h0)/e;
          float calm=vnoise(p*.07+uTime*.01);
          g*=mix(.05,.2,calm)/(1.+dist*.018);
          float ringGlow=0.;
          for(int i=0;i<${RIPPLES};i++){
            float age=uTime-uRipples[i].z;
            if(age>0. && age<3.6){
              vec2 q=p-uRipples[i].xy; float d=length(q)+1e-4; float r=age*1.7;
              float env=exp(-pow((d-r)*2.1,2.))*exp(-age*1.15)*smoothstep(0.,.15,age);
              float w=sin((d-r)*8.5)*env;
              g+=q/d*w*.5; ringGlow+=env*.12;
            }
          }
          vec3 N=normalize(vec3(-g.x,1.,-g.y));
          vec2 uv=vUv.xy/vUv.w;
          uv+=vec2(N.x*.055,-abs(N.z)*.02+N.z*.085);
          vec3 refl=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
          float c=max(dot(N,V),0.);
          float F=mix(.1,1.,pow(1.-c,3.1));
          // light scattering inside shallow swells
          vec3 body=mix(uDeep,uDeep*1.7+uHorizon*.05,smoothstep(.35,.8,h0));
          vec3 col=mix(body,refl*.96,F);
          vec3 R=reflect(-V,N); R.y=abs(R.y);
          float s=max(dot(R,uSunDir),0.);
          float sparkle=step(.62,vnoise(p*9.+uTime*1.7));
          col+=uSunCol*uSunPow*(pow(s,620.)*2.6*(.3+sparkle)+pow(s,60.)*.07);
          col+=ringGlow*mix(uHorizon,uSunCol,.3);
          float f=1.-exp(-pow(dist*uFogD*1.35,1.35));
          vec3 hz=skyLite(normalize(vec3(-V.x,.035,-V.z)));
          col=mix(col,hz,clamp(f,0.,1.));
          gl_FragColor=vec4(col,1.);
        }`,
    },
  });
  const mat = reflector.material as ShaderMaterial;
  Object.assign(mat.uniforms, U);
  reflector.rotation.x = -Math.PI / 2;
  return { mesh: reflector, uniforms: mat.uniforms };
}

// ---------------------------------------------------------------------------
// Mountains and far shore
// ---------------------------------------------------------------------------
function terrainHeight(x: number, z: number) {
  const r = Math.hypot(x, z);
  const shore = smooth(40 + noise2(x * 0.05, z * 0.05) * 12, 74, r);
  const mountains = smooth(62, 118, r);
  const falloff = 1 - smooth(150, 185, r) * 0.6;
  const big = ridged(x * 0.0135 + 4, z * 0.0135 + 9, 7);
  const mask = smooth(0.2, 0.75, fbm(x * 0.009 + 40, z * 0.009 + 13, 3));
  return (
    -1.6 +
    shore * (2.2 + fbm(x * 0.06, z * 0.06, 4) * 3.2) +
    mountains * falloff * (4 + big * (13 + mask * 34))
  );
}

export function makeTerrain() {
  const seg = 560;
  const rings = 74;
  const pos = new Float32Array((seg + 1) * (rings + 1) * 3);
  const idx: number[] = [];
  let k = 0;
  for (let j = 0; j <= rings; j++) {
    const r = 38 + 150 * Math.pow(j / rings, 1.25);
    for (let i = 0; i <= seg; i++) {
      const a = ((i % seg) / seg) * Math.PI * 2;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      pos[k++] = x;
      pos[k++] = terrainHeight(x, z);
      pos[k++] = z;
      if (i < seg && j < rings) {
        const n = j * (seg + 1) + i;
        idx.push(n, n + seg + 1, n + 1, n + 1, n + seg + 1, n + seg + 2);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const uniforms = { ...U, uRidge: { value: new Color() }, uLit: { value: new Color() } };
  const mat = new ShaderMaterial({
    side: DoubleSide,
    uniforms,
    vertexShader: `varying vec3 vW,vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `${COMMON}
      varying vec3 vW,vN; uniform vec3 uRidge,uLit;
      void main(){
        vec3 N=normalize(vN); if(N.y<0.) N=-N;
        float n=vnoise3(vW*vec3(.35,.9,.35)), n2=vnoise3(vW*1.4), n3=vnoise3(vW*vec3(.9,3.4,.9)), n4=vnoise3(vW*4.3);
        // gullies run downhill, ledges run across
        float gully=vnoise(vec2(dot(vW.xz,vec2(.62,.41))+vW.x*vW.z*.002,vW.y*.12+n*1.5));
        N=normalize(N+vec3(n-.5+(gully-.5)*.8,(n3-.5)*.5,n2-.5+(n4-.5)*.5)*.75);
        float slope=smoothstep(.42,.8,N.y);
        vec3 rock=mix(vec3(dot(uRidge,vec3(.33)))*1.25,uRidge,.45)*(.62+.6*n3)*(.75+.5*gully);
        vec3 meadow=mix(uRidge*vec3(.85,1.15,.7),uLit*.4+uRidge*.6,n*.6)*(.7+.5*n2);
        vec3 alb=mix(rock,meadow,slope*smoothstep(24.,6.,vW.y));
        float snow=smoothstep(15.,24.,vW.y+n*8.+n3*3.)*smoothstep(.34,.6,N.y);
        float nl=max(dot(N,normalize(uSunDir+vec3(0.,.22,0.))),0.);
        vec3 col=alb*(.55+.45*uAmb)+uLit*pow(nl,1.4)*uSunPow*.42;
        col=mix(col,mix(uMid,uLit,.3)*(.5+nl*1.),snow*.88);
        gl_FragColor=vec4(applyFog(col,vW),1.);
      }`,
  });
  return { mesh: new Mesh(geo, mat), uniforms };
}

/** Thousands of conifers along the far shore. They give the mountains their scale. */
export function makeForest(ridge: { value: Color }, litC: { value: Color }, count: number) {
  // Seven drooping skirts of branches, each ragged at the hem, around a bare trunk
  const p: number[] = [];
  const TIERS = 7;
  const SEG = 9;
  const shape = rng(14);
  for (let k = 0; k < TIERS; k++) {
    const u = k / TIERS;
    const y0 = 0.28 + u * 1.5;
    const rad = 0.46 * Math.pow(1 - u, 0.85) + 0.05;
    const rim = Array.from({ length: SEG * 2 }, (_, i) => {
      const a = (i / (SEG * 2)) * Math.PI * 2 + k * 0.7;
      const out = rad * (i % 2 ? 0.58 : 0.86 + shape() * 0.3);
      return [Math.cos(a) * out, y0 - (i % 2 ? -0.05 : 0.05 + shape() * 0.06), Math.sin(a) * out];
    });
    const top = [0, y0 + 0.42 - u * 0.1, 0];
    rim.forEach((v, i) => p.push(...top, ...rim[(i + 1) % rim.length], ...v));
  }
  const geo = mergeGeometries([
    new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(p), 3)),
    new CylinderGeometry(0.03, 0.05, 0.4, 5, 1, true).toNonIndexed().translate(0, 0.15, 0).deleteAttribute("uv").deleteAttribute("normal"),
  ]);
  geo.computeVertexNormals();
  const mat = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { ...U, uRidge: ridge, uLit: litC },
    vertexShader: `varying vec3 vW,vN; varying float vH,vR,vE; void main(){
      vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vW=w.xyz; vH=position.y; vE=length(position.xz)/(.5*(1.-position.y*.45)+.05); vR=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5); vN=normalize(mat3(instanceMatrix)*normal);
      gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON}
      varying vec3 vW,vN; varying float vH,vR,vE; uniform vec3 uRidge,uLit;
      void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
        vec3 V=normalize(cameraPosition-vW); float nl=max(dot(N,uSunDir)*.7+.3,0.); float back=pow(max(dot(-V,uSunDir),0.),4.);
        float tip=smoothstep(.45,1.,vE);
        vec3 leaf=mix(uRidge,uRidge*vec3(.82,1.18,.72)+uLit*.045,vR*.8);
        vec3 c=leaf*(.3+.42*tip+.16*vH)*(.7+.5*vR)*(.7+.4*uAmb)+uLit*nl*nl*.36*uSunPow*(.35+.65*tip)+uSunCol*back*tip*uSunPow*.22;
        gl_FragColor=vec4(applyFog(c,vW),1.); }`,
  });
  const mesh = new InstancedMesh(geo, mat, count);
  const r = rng(77);
  const o = new Object3D();
  let n = 0;
  let guard = 0;
  while (n < count && guard++ < count * 40) {
    const a = r() * Math.PI * 2;
    const rad = 42 + Math.pow(r(), 1.4) * 52;
    const x = Math.sin(a) * rad;
    const z = Math.cos(a) * rad;
    const y = terrainHeight(x, z);
    if (y < 0.12 || y > 13 || fbm(x * 0.05 + 80, z * 0.05, 3) < 0.4) continue;
    const s = 0.8 + r() * 1.5;
    o.position.set(x, y - 0.15, z);
    o.scale.set(s * (0.8 + r() * 0.4), s * (0.9 + r() * 0.8), s);
    o.rotation.y = r() * 6;
    o.updateMatrix();
    mesh.setMatrixAt(n++, o.matrix);
  }
  mesh.count = n;
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// Reeds and rocks framing each view
// ---------------------------------------------------------------------------
const local = new Vector3();
const yAxis = new Vector3(0, 1, 0);
function toWorld(stop: number, x: number, z: number) {
  return local.set(x, 0, z).applyAxisAngle(yAxis, stop * STEP);
}

/** True when a point would stand between any camera and its title. */
function blocksView(x: number, z: number) {
  for (let s = 0; s < 8; s++) {
    const a = s * STEP;
    const lx = x * Math.cos(a) - z * Math.sin(a);
    const lz = x * Math.sin(a) + z * Math.cos(a);
    if (lz > -1.5 && lz < CAM_R + 1 && Math.abs(lx) < (CAM_R - lz) * 0.61 * 0.9 + 0.5) return true;
    if (Math.hypot(lx, lz - CAM_R) < 4.2) return true;
  }
  return false;
}

export function makeReeds(perStop: number) {
  const SEG = 7;
  const base = new BufferGeometry();
  const p: number[] = [];
  const ix: number[] = [];
  for (let i = 0; i <= SEG; i++) {
    p.push(-1, i / SEG, 0, 1, i / SEG, 0);
    if (i < SEG) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  base.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  base.setIndex(ix);
  let n = perStop * 8;
  const aPos = new Float32Array(n * 4); // x, z, height, plume?
  const aRnd = new Float32Array(n * 4); // lean dir, lean, width, phase
  const r = rng(5);
  let k = 0;
  for (let s = 0; s < 8; s++) {
    // Tufts hug the left and right edges so the middle of the frame stays open.
    const tufts = Array.from({ length: 9 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const z = i < 5 ? 3.6 + r() * 4.6 : -2 - r() * 10;
      const x = side * (i < 5 ? (15 - z) * 0.61 * (0.9 + r() * 0.16) : 9.6 + r() * 4 - z * 0.28);
      return { x, z, h: i < 5 ? 0.75 + r() * 0.5 : 1.1 + r() * 0.7, w: 0.28 + r() * 0.42 };
    });
    for (let i = 0; i < perStop; i++) {
      const t = tufts[Math.floor(r() * tufts.length)];
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * t.w * 1.5;
      const w = toWorld(s, t.x + Math.cos(a) * d * 1.5, t.z + Math.sin(a) * d);
      if (blocksView(w.x, w.z)) continue;
      const plume = r() < 0.085 ? 1 : 0;
      aPos.set([w.x, w.z, t.h * (0.45 + r() * 0.75) * (plume ? 1.55 : 1) * (1.25 - (d / t.w) * 0.4), plume], k * 4);
      aRnd.set([r() * Math.PI * 2, 0.1 + r() * 0.55, 0.011 + r() * 0.012, r() * 6.28], k * 4);
      k++;
    }
  }
  n = k;
  const geo = new InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute("position", base.getAttribute("position"));
  geo.setAttribute("aPos", new InstancedBufferAttribute(aPos, 4));
  geo.setAttribute("aRnd", new InstancedBufferAttribute(aRnd, 4));
  geo.instanceCount = n;
  const uniforms = { ...U, uReed: { value: new Color() }, uGust: { value: 0 } };
  const mat = new ShaderMaterial({
    side: DoubleSide,
    uniforms,
    vertexShader: `${COMMON}
      attribute vec4 aPos,aRnd; uniform float uGust; varying vec3 vW; varying float vT,vP,vS;
      void main(){
        float t=position.y; float H=aPos.z;
        float gust=vnoise(aPos.xy*.22+vec2(uTime*.55,uTime*.2));
        float sway=(gust-.35)*.42*(1.+uGust*1.6)+sin(uTime*1.6+aRnd.w)*.035;
        vec2 lean=vec2(cos(aRnd.x),sin(aRnd.x))*aRnd.y*.55+vec2(.8,.45)*sway;
        vec3 c=vec3(aPos.x,-.1,aPos.y);
        c.xz+=lean*t*t*H; c.y+=t*H*(1.-.28*dot(lean,lean)*t);
        vec3 toC=normalize(cameraPosition-c); vec3 side=normalize(cross(vec3(0,1,0),toC));
        float plume=aPos.w*smoothstep(.66,.74,t)*smoothstep(1.02,.86,t);
        float w=aRnd.z*min(1.,length(cameraPosition-c)*.11)*(1.-t*.9)*(1.-aPos.w*.45)+plume*.034;
        c+=side*position.x*w;
        vW=c; vT=t; vP=plume; vS=position.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);
      }`,
    fragmentShader: `${COMMON}
      uniform vec3 uReed; varying vec3 vW; varying float vT,vP,vS;
      void main(){
        vec3 V=normalize(cameraPosition-vW);
        float back=pow(max(dot(-V,uSunDir),0.),3.);
        vec3 c=uReed*(.35+.75*vT)*(uAmb*.8+.35)+uReed*uSunCol*uKey*uSunPow*(.25+back*1.5)*vT;
        c=mix(c,mix(uReed,uSunCol,.35)*(.5+back*1.3)*uSunPow+uReed*.4,vP);
        c*=.86+.14*vS;
        gl_FragColor=vec4(applyFog(c,vW),1.);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export function rockGeometry(seed: number, detail = 4) {
  const g = new IcosahedronGeometry(1, detail);
  const p = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = fbm(x * 1.5 + seed * 7.3 + z * 0.7, y * 1.6 + z * 1.3 + seed, 4);
    const s = 0.62 + n * 0.75;
    p.setXYZ(i, x * s, y * s, z * s);
  }
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}

export function makeRockMaterial(ridge: { value: Color }) {
  return new ShaderMaterial({
    uniforms: { ...U, uRidge: ridge },
    vertexShader: `varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON}
      varying vec3 vW,vN; uniform vec3 uRidge;
      void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
        float n=vnoise3(vW*5.),n2=vnoise3(vW*17.);
        N=normalize(N+(vec3(n,n2,vnoise3(vW*9.))-.5)*.6);
        float wet=smoothstep(.22,.04,vW.y+n*.08);
        vec3 alb=mix(uRidge,vec3(dot(uRidge,vec3(.33)))*1.1,.5)*(.5+n*.7)*(1.-wet*.55);
        vec3 c=lit(alb,N,V,mix(16.,70.,wet),.12+wet*.55);
        gl_FragColor=vec4(applyFog(c,vW),1.); }`,
  });
}

export function makeRocks(mat: ShaderMaterial) {
  const r = rng(21);
  const geos: BufferGeometry[] = [];
  const m = new Matrix4();
  for (let s = 0; s < 8; s++) {
    for (let i = 0; i < 7; i++) {
      const side = i % 2 ? 1 : -1;
      const near = i < 2;
      const z = near ? 6 + r() * 2.5 : -3 - r() * 12;
      const x = side * (near ? (15 - z) * 0.61 * (0.86 + r() * 0.2) : 9.8 + r() * 5 - z * 0.3);
      const w = toWorld(s, x, z);
      if (blocksView(w.x, w.z)) continue;
      const g = rockGeometry(s * 9 + i, 3);
      const k = near ? 0.22 + r() * 0.3 : 0.45 + r() * 0.9;
      g.scale(k * 1.5, k * 0.75, k * 1.2);
      g.applyMatrix4(m.makeRotationY(r() * 6));
      g.translate(w.x, -0.04, w.z);
      geos.push(g);
    }
  }
  return new Mesh(mergeGeometries(geos), mat);
}

// ---------------------------------------------------------------------------
// Mist and drifting light
// ---------------------------------------------------------------------------
export function makeMist() {
  const n = 46;
  const geo = new InstancedBufferGeometry();
  const q = new PlaneGeometry(1, 1);
  geo.index = q.index;
  geo.setAttribute("position", q.getAttribute("position"));
  const a = new Float32Array(n * 4);
  const r = rng(9);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + r() * 0.3;
    const rad = 9 + r() * 30;
    a.set([Math.sin(ang) * rad, Math.cos(ang) * rad, 10 + r() * 14, r() * 100], i * 4);
  }
  geo.setAttribute("aM", new InstancedBufferAttribute(a, 4));
  geo.instanceCount = n;
  const uniforms = { ...U, uMist: { value: new Color() }, uAmt: { value: 0.5 } };
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `attribute vec4 aM; varying vec2 vUv; varying float vS,vD; uniform float uTime;
      void main(){ vec3 c=vec3(aM.x,.0,aM.y); c.xz+=vec2(sin(uTime*.03+aM.w),cos(uTime*.024+aM.w))*3.;
        vec3 to=cameraPosition-c; to.y=0.; vD=length(to); to/=vD; vec3 side=vec3(to.z,0.,-to.x);
        vec3 w=c+side*position.x*aM.z+vec3(0,1,0)*(position.y+.36)*aM.z*.2;
        vUv=position.xy+.5; vS=aM.w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `${COMMON}
      uniform vec3 uMist; uniform float uAmt; varying vec2 vUv; varying float vS,vD;
      void main(){ vec2 q=vUv*2.-1.; float m=smoothstep(1.,.1,length(q*vec2(1.,1.05)));
        float n=fbm(vUv*vec2(4.5,1.6)+vS+vec2(uTime*.03,uTime*.008));
        float a=m*smoothstep(.28,.78,n)*uAmt*.55*smoothstep(5.,12.,vD);
        gl_FragColor=vec4(uMist*(.8+.2*uAmb),a); }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.layers.set(NO_REFLECT);
  return { mesh, uniforms };
}

export function makeSparks(count: number) {
  const pos = new Float32Array(count * 3);
  const rnd = new Float32Array(count * 2);
  const r = rng(33);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 15;
    pos.set([Math.sin(a) * d, r() * 9, Math.cos(a) * d], i * 3);
    rnd.set([r(), r()], i * 2);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("aR", new BufferAttribute(rnd, 2));
  const uniforms = { ...U, uCol: { value: new Color() }, uAmt: { value: 0 }, uPx: { value: 1 } };
  const mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms,
    vertexShader: `attribute vec2 aR; uniform float uTime,uPx; varying float vA;
      void main(){ vec3 p=position; float t=uTime*(.08+aR.x*.16);
        p.y=mod(p.y+t,9.); p.x+=sin(uTime*.4+aR.y*40.)*.5; p.z+=cos(uTime*.33+aR.x*40.)*.5;
        vA=smoothstep(0.,1.,p.y)*smoothstep(9.,6.,p.y)*(.45+.55*sin(uTime*(1.+aR.y*2.)+aR.x*60.));
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*(3.+pow(aR.y,5.)*20.)/-mv.z*4.; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAmt; varying float vA;
      void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d); gl_FragColor=vec4(uCol*a*a*vA*uAmt*.9,1.); }`,
  });
  const mesh = new Points(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return { mesh, uniforms };
}

export function group(stop: number) {
  const g = new Group();
  g.rotation.y = stop * STEP;
  return g;
}
export { clamp };
