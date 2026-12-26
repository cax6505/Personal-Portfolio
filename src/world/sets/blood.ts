import {
  BackSide, Color, DoubleSide, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, LatheGeometry,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, Scene, ShaderMaterial,
  SphereGeometry, TorusGeometry, Vector2, Vector3,
} from "three";
import { canvas, gloss, letterMaterials, studio, sun, type Kit, type WorldSet } from "../kit";
import { Word } from "../letters";
import { rng, smooth } from "../noise";

/** Real probabilities from the project's saved test predictions (results/m3/test_predictions.csv). */
import scores from "./blood-scores.json";

/** Malaria Cells: a stained blood smear under the microscope. Some cells carry the parasite. */
export function makeBlood(kit: Kit): WorldSet {
  const scene = new Scene();
  const fog = new Color("#f1d3cf");
  scene.background = fog;
  scene.fog = new Fog(new Color("#d99b9d"), 17, 44);
  scene.environment = studio(kit.renderer, "#ffe9e2", "#d99aa6", [
    { at: [0, 16, 2], size: [16, 16], color: "#fff6ee", power: 5 },
    { at: [-15, 4, 8], size: [6, 10], color: "#ffd9e2", power: 3 },
    { at: [15, 6, 4], size: [5, 10], color: "#e3d2ff", power: 3.4 },
  ], 0.8);
  scene.environmentIntensity = 0.7;
  scene.add(new HemisphereLight("#fff2ec", "#c9788c", 0.9), sun("#fff3e6", 2.1, [-8, 18, 10], [0, 1, -2], 14, kit.small ? 1024 : 2048));

  // The light field behind the slide
  const field = { value: 0 };
  const back = new Mesh(new SphereGeometry(70, 48, 32), new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms: { uT: field },
    vertexShader: `varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vP; uniform float uT; void main(){ vec3 d=normalize(vP); float g=length((d.xy-vec2(.02,.2))*vec2(.8,1.05)); vec3 c=mix(vec3(1.,.93,.88),vec3(.93,.66,.68),smoothstep(.02,.55,g)); c=mix(c,vec3(.62,.3,.42),smoothstep(.45,.95,g)); float cell=0.; for(int i=0;i<9;i++){ float f=float(i); vec2 q=vec2(fract(sin(f*12.9)*43.7)*1.7-.85+sin(uT*.05+f)*.02,fract(sin(f*7.1)*91.3)*.7-.12); float r=.07+.06*fract(f*.37); float l=length(d.xy-q); cell+=smoothstep(r,r*.55,l)*.09-smoothstep(r*.5,.0,l)*.05; } c=mix(c,vec3(.8,.36,.42),cell*2.2); gl_FragColor=vec4(c*c*.98,1.); }`,
  }));
  scene.add(back);

  // Glass slide with an etched scale
  // It fades out with distance, so there is no edge where the glass stops
  const fade = canvas(8, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#000");
    g.addColorStop(0.42, "#000");
    g.addColorStop(0.72, "#fff");
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 256);
  }, false);
  const slide = new Mesh(new PlaneGeometry(70, 60), new MeshStandardMaterial({ color: "#d58f95", roughness: 0.12, alphaMap: fade, transparent: true, depthWrite: false }));
  slide.renderOrder = -1;
  slide.rotation.x = -Math.PI / 2;
  slide.position.z = -12;
  slide.receiveShadow = true;
  scene.add(slide);
  gloss(slide, { res: kit.small ? 512 : 1024, strength: 0.7, blur: 1.6, bump: 0.01, fresnel: 0.55 });
  const scale = canvas(2048, 128, (c) => {
    c.strokeStyle = c.fillStyle = "#6d1f45";
    c.lineWidth = 3;
    c.font = `560 34px ${kit.font}`;
    c.textAlign = "center";
    for (let i = 0; i <= 100; i++) {
      const x = 24 + i * 20;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, i % 10 ? (i % 5 ? 18 : 28) : 44);
      c.stroke();
      if (i % 10 === 0) c.fillText(`${i}`, x, 86);
    }
  });
  const ruler = new Mesh(new PlaneGeometry(19, 1.19), new MeshBasicMaterial({ map: scale, transparent: true, opacity: 0.6, depthWrite: false }));
  ruler.rotation.x = -Math.PI / 2;
  ruler.position.set(0, 0.01, 2.1);
  scene.add(ruler);

  // Biconcave cells. aI: 0 healthy, 1 infected; aS: how far the scan has revealed it; aT: stain tone.
  const profile: Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const x = i / 18;
    profile.push(new Vector2(x, 0.5 * Math.sqrt(Math.max(0, 1 - x * x)) * (0.207 + 2.003 * x * x - 1.123 * x * x * x * x)));
  }
  const lower = profile.slice(0, -1).map((p) => new Vector2(p.x, -p.y));
  const cellGeo = new LatheGeometry([...lower, ...profile.slice().reverse()], kit.small ? 32 : 48);
  const COUNT = kit.small ? 46 : 84;
  const infected = new Float32Array(COUNT);
  const reveal = new Float32Array(COUNT);
  const tone = new Float32Array(COUNT);
  const r = rng(41);
  const cells: { p: Vector3; s: number; q: Quaternion; axis: Vector3; spin: number; ph: number; front: boolean }[] = [];
  const o = new Object3D();
  const camera = new Vector3(0, 3, 15);
  // Placed by hand where the title leaves room; the rest fills the depth behind
  const hero: [number, number, number, number, number][] = [
    [-7.3, 5.9, -2.2, 1.45, 0], [-3.7, 5.3, -3.4, 1.35, 1], [0.1, 6.15, -2.6, 1.6, 1], [3.7, 5.1, -3.2, 1.3, 0], [7.2, 6.1, -2.4, 1.5, 1], [-9.6, 2.7, -4, 1.3, 0], [9.9, 2.6, -4.4, 1.3, 0],
  ];
  for (let i = 0; i < COUNT; i++) {
    const h = hero[i];
    const z = h ? h[2] : -7 - r() * 30;
    const p = h ? new Vector3(h[0], h[1], z) : new Vector3((r() - 0.5) * (22 - z * 1.25), 0.8 + r() * (7.5 - z * 0.42), z);
    infected[i] = h ? h[4] : r() < 0.2 ? 1 : 0;
    tone[i] = r();
    // Hero cells show their flat side, where the parasite sits
    o.position.copy(p);
    o.up.set(0, 1, 0);
    o.lookAt(camera);
    o.rotateX(Math.PI / 2 + (h ? (r() - 0.5) * 0.7 : (r() - 0.5) * 2.4));
    o.rotateZ(h ? (r() - 0.5) * 0.6 : r() * 3);
    cells.push({ p, s: h ? h[3] : 0.8 + r() * 0.7, q: o.quaternion.clone(), axis: new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), spin: (r() - 0.5) * (h ? 0.24 : 0.7), ph: r() * 6.28, front: !!h });
  }
  cellGeo.setAttribute("aI", new InstancedBufferAttribute(infected, 1));
  const revealAttr = new InstancedBufferAttribute(reveal, 1);
  cellGeo.setAttribute("aS", revealAttr);
  cellGeo.setAttribute("aT", new InstancedBufferAttribute(tone, 1));
  const cellMat = new MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, side: DoubleSide, fog: false });
  cellMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aI,aS,aT; varying float vI,vS,vK,vDist; varying vec3 vO;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvI=aI; vS=aS; vK=aT; vO=position; float wob=sin(position.x*3.+aT*40.)*.03+sin(position.z*4.+aT*70.)*.025; transformed.xz*=1.+wob;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvDist=-mvPosition.z;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying float vI,vS,vK,vDist; varying vec3 vO;
        float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }`)
      .replace("#include <color_fragment>", `
        vec2 q=vO.xz; float rad=length(q);
        vec3 pink=mix(vec3(.80,.27,.27),vec3(.72,.33,.46),vK);
        float mott=nn(q*5.+vK*50.)*.6+nn(q*13.+vK*90.)*.4;
        vec3 col=pink*(.82+.28*mott); col=mix(col*1.28+.05,col,smoothstep(.0,.62,rad)); col*=1.-.22*smoothstep(.8,1.,rad);
        if(vI>.5){
          float a=vK*6.283; vec2 c=vec2(cos(a),sin(a))*.36; vec2 d=q-c; float n=(nn(d*3.2+vK*30.)-.5)*.13;
          float ring=smoothstep(.06,.01,abs(length(d*vec2(1.,1.12))-.22+n));
          float dot1=smoothstep(.105,.06,length(d-vec2(cos(a*3.),sin(a*3.))*.25+n)); float dot2=smoothstep(.06,.03,length(d-vec2(cos(a*3.+1.),sin(a*3.+1.))*.26));
          float haze=smoothstep(.42,.1,length(d))*.35;
          col=mix(col,vec3(.36,.1,.36),max(haze,ring*.85)); col=mix(col,vec3(.12,.0,.17),max(dot1,dot2));
        }
        diffuseColor.rgb=col;`)
      .replace("#include <opaque_fragment>", `
        float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2);
        outgoingLight+=vec3(1.,.55,.5)*fr*.42;                       // light coming through the thin rim
        outgoingLight+=mix(vec3(.25,.55,.5),vec3(1.3,.1,.75),vI)*vS*(.12+fr*1.1);
        outgoingLight=mix(outgoingLight,vec3(.95,.72,.70),clamp(1.-exp(-max(vDist-15.,0.)*.055),0.,.93));
        #include <opaque_fragment>`);
  };
  const mesh = new InstancedMesh(cellGeo, cellMat, COUNT);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  // The scan: a sheet of light, then a bracket and a score for each cell in front
  const sheet = new Mesh(new PlaneGeometry(14, 12), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uO: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uO; void main(){ float l=.5+.5*sin(vUv.y*260.); gl_FragColor=vec4(vec3(.55,.05,.42),uO*(.10+.08*l)*smoothstep(1.,.85,vUv.y)); }`,
  }));
  sheet.rotation.y = Math.PI / 2 - 0.32;
  sheet.position.set(0, 6, -3);
  sheet.renderOrder = 8;
  scene.add(sheet);
  const tags = hero.slice(0, 5).map((h, i) => {
    const g = new Group();
    const bad = h[4] === 1;
    const col = bad ? "#a3005f" : "#1f6b60";
    const ring = new Mesh(new TorusGeometry(1.24, 0.026, 8, 90), new MeshBasicMaterial({ color: col, transparent: true }));
    const p = bad ? scores.parasitized[i % scores.parasitized.length] : scores.uninfected[i % scores.uninfected.length];
    const map = canvas(640, 150, (c) => {
      c.fillStyle = col;
      c.beginPath();
      c.roundRect(4, 4, 632, 142, 18);
      c.fill();
      c.fillStyle = "#fff";
      c.font = `600 68px ${kit.font}`;
      c.textBaseline = "middle";
      c.fillText(bad ? "Parasitized" : "Uninfected", 36, 80);
      c.textAlign = "right";
      c.fillText((bad ? p : 1 - p).toFixed(3), 606, 80);
    });
    const label = new Mesh(new PlaneGeometry(2.3, 0.54), new MeshBasicMaterial({ map, transparent: true }));
    label.position.set(0, -1.5, 0.1);
    g.add(ring, label);
    g.renderOrder = 9;
    ring.renderOrder = label.renderOrder = 9;
    g.position.set(h[0], h[1], h[2]);
    g.scale.setScalar(h[3]);
    scene.add(g);
    return { g, ring, label, at: 0 };
  });

  let scan = 99;
  let shown = 0;
  let runs = 0;
  const word = new Word("Malaria Cells", ["Malaria", "Cells"], 15.6, 4.6, 0, letterMaterials("#4a0638", "#c2184f", { rough: 0.34, coat: 0.6 }));
  scene.add(word.group);
  const q = new Quaternion();
  const focus = new Vector3(0, 5.2, -3);

  return {
    scene, word, focus, radius: 4.4, bloom: 0.1, exposure: 0.98,
    rig: { r: 15, h: 2.5, look: 3.15 },
    narrowRig: { r: 17, h: 3, look: 3 },
    fit(h, _vw, narrow) {
      const spots: [number, number][] = narrow ? [[-2.6, 8.2], [1.9, 7.7], [-0.4, 10.4], [3.4, 10.2], [-3.6, 11.4], [-9.6, 3], [9.6, 3]] : hero.map((v) => [v[0], v[1]]);
      cells.slice(0, hero.length).forEach((c, i) => {
        c.p.set(spots[i][0], Math.max(spots[i][1], narrow ? h + 1.5 : 0), hero[i][2]);
      });
      focus.set(0, narrow ? 8 : 5.2, -3);
    },
    act() {
      scan = 0;
      runs++;
      return runs % 2
        ? "Each score is a real one, taken from the saved test predictions."
        : "97.59% right on 5,512 test cells. It still misses 74 infected ones.";
    },
    update({ t, dt, v }) {
      field.value = t;
      scan += dt;
      const x = -12 + scan * 11;
      const live = scan < 2.4;
      (sheet.material as ShaderMaterial).uniforms.uO.value = live ? smooth(0, 0.2, scan) * smooth(2.4, 1.9, scan) : 0;
      sheet.position.x = x;
      shown = scan < 7.5 ? 1 : Math.max(0, shown - dt * 1.4);
      cells.forEach((c, i) => {
        q.setFromAxisAngle(c.axis, c.front ? Math.sin(t * c.spin + c.ph) * 0.3 : t * c.spin + c.ph);
        o.quaternion.copy(q).multiply(c.q);
        o.position.set(c.p.x + Math.sin(t * 0.22 + c.ph) * 0.18, c.p.y + Math.sin(t * 0.37 + c.ph * 2) * 0.16, c.p.z);
        o.scale.setScalar(c.s * (0.2 + 0.8 * smooth(0.1, 0.9, v)));
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        const want = c.p.x < x && scan < 90 ? shown : 0;
        reveal[i] += (want - reveal[i]) * (1 - Math.exp(-dt * 9));
        const tag = tags[i];
        if (tag) {
          tag.g.position.set(o.position.x, o.position.y, o.position.z + 0.9);
          tag.g.visible = reveal[i] > 0.02;
          (tag.ring.material as MeshBasicMaterial).opacity = (tag.label.material as MeshBasicMaterial).opacity = reveal[i];
          tag.g.scale.setScalar(c.s * (1.25 - 0.25 * reveal[i]));
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      revealAttr.needsUpdate = true;
    },
  };
}
