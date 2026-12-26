import { Color, ExtrudeGeometry, Group, Material, Mesh, ShaderMaterial, ShapePath } from "three";
import { COMMON, U } from "./glsl";
import data from "./letterforms.json";

type Glyphs = Record<string, { ha: number; o: string }>;
const glyphs = data.glyphs as Glyphs;
const kern = data.kern as Record<string, number>;
const UPM = data.resolution;
export const CAP = data.cap / UPM;

const cache = new Map<string, ExtrudeGeometry>();

function glyphGeometry(ch: string) {
  const hit = cache.get(ch);
  if (hit) return hit;
  const t = glyphs[ch].o.split(" ");
  const path = new ShapePath();
  const k = 1 / UPM;
  let i = 0;
  const num = () => Number(t[i++]) * k;
  while (i < t.length) {
    const op = t[i++];
    if (op === "m") path.moveTo(num(), num());
    else if (op === "l") path.lineTo(num(), num());
    else if (op === "q") {
      const x = num();
      const y = num();
      path.quadraticCurveTo(num(), num(), x, y);
    }
  }
  const geo = new ExtrudeGeometry(path.toShapes(), {
    depth: 0.17,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.007,
    bevelOffset: -0.004,
    bevelSegments: 2,
    curveSegments: 9,
  });
  cache.set(ch, geo);
  return geo;
}

export interface Letter {
  mesh: Mesh;
  lift: number;
  vel: number;
  x: number;
}

/** A word built from extruded letters. It stands in the lake, or on solid ground when given its own materials. */
export class Word {
  group = new Group();
  letters: Letter[] = [];
  /** World height of the whole block above the water. */
  height = 0;
  private lines: string[] = [];
  private mat: ShaderMaterial;

  constructor(private text: string, private wrap: string[], private maxWidth = 15.2, private maxScale = 4.6, private shift = 0, private solid?: Material[]) {
    this.mat = new ShaderMaterial({
      uniforms: { ...U, uCol: { value: new Color() }, uSide: { value: new Color() } },
      vertexShader: `varying vec3 vW,vN,vO; void main(){ vO=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${COMMON}
        varying vec3 vW,vN,vO; uniform vec3 uCol,uSide;
        void main(){
          vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
          float front=smoothstep(.75,.98,vO.z);
          float n=vnoise(vW.xy*3.+vW.z);
          vec3 face=uCol*(.9+.1*smoothstep(0.,3.,vW.y)+(n-.5)*.05);
          vec3 side=uSide*(.45+.6*uAmb*(N.y*.4+.6))+uSunCol*uSunPow*uKey*max(dot(N,uSunDir),0.)*.35*uSide;
          vec3 c=mix(side,face,front);
          // bevel catches the light
          float bev=(1.-front)*smoothstep(.2,.7,vO.z);
          c+=bev*(uSunCol*uSunPow*.35+uHorizon*.2);
          // light bouncing off the ripples, and a wet line where the letter meets the lake
          float ca=pow(1.-abs(vnoise(vec2(vW.x*1.7+vW.z*1.7,vW.y*2.6-uTime*.45)+uTime*.12)*2.-1.),7.);
          c+=ca*exp(-max(vW.y,0.)*1.5)*(uHorizon*.35+uSunCol*uSunPow*.22)*(.25+.75*dot(uCol,vec3(.33)));
          c*=1.-.45*smoothstep(.13,.02,vW.y);
          gl_FragColor=vec4(mix(c,applyFog(c,vW),.45),1.);
        }`,
    });
  }

  colors(a: Color, b: Color) {
    (this.mat.uniforms.uCol.value as Color).copy(a);
    (this.mat.uniforms.uSide.value as Color).copy(b);
  }

  /** Lay the word out for the visible width (world units) at the letters' depth. */
  layout(visibleWidth: number, narrow: boolean) {
    const lines = narrow ? this.wrap : [this.text];
    if (lines.join() !== this.lines.join()) {
      this.group.clear();
      this.letters = [];
      this.lines = lines;
      lines.forEach((line, li) => {
        for (const ch of line) {
          if (ch === " ") continue;
          const mesh = new Mesh<ExtrudeGeometry, Material | Material[]>(glyphGeometry(ch), this.solid ?? this.mat);
          mesh.castShadow = mesh.receiveShadow = !!this.solid;
          mesh.userData.line = li;
          this.group.add(mesh);
          this.letters.push({ mesh, lift: 0, vel: 0, x: 0 });
        }
      });
    }
    const track = 0.012;
    const widths = lines.map((l) => {
      let w = 0;
      for (let i = 0; i < l.length; i++) {
        w += (l[i] === " " ? 0.3 : glyphs[l[i]].ha / UPM + track) + (kern[l.slice(i, i + 2)] ?? 0) / UPM;
      }
      return w - track;
    });
    const target = Math.min(visibleWidth * (narrow ? 0.88 : 0.8), narrow ? 99 : this.maxWidth);
    this.group.position.x = narrow ? 0 : this.shift;
    let k = 0;
    const scales = widths.map((w) => Math.min(target / w, narrow ? 2.8 : this.maxScale));
    const s = Math.min(...scales);
    this.height = 0;
    for (let li = lines.length - 1; li >= 0; li--) {
      const y = li === lines.length - 1 ? (this.solid ? 0 : -0.035 * s) : this.height + 0.1 * s;
      this.height = y + CAP * s;
      let x = (-widths[li] * s) / 2;
      const line = lines[li];
      const start = lines.slice(0, li).join("").replace(/ /g, "").length;
      k = start;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === " ") {
          x += 0.3 * s;
          continue;
        }
        const L = this.letters[k++];
        const adv = (glyphs[ch].ha / UPM + track + (kern[line.slice(i, i + 2)] ?? 0) / UPM) * s;
        L.mesh.scale.set(s, s, s * (this.solid ? 1.15 : 0.9));
        L.mesh.position.set(x, y, -0.08 * s);
        L.mesh.userData.y = y;
        L.x = x + adv / 2;
        x += adv;
      }
    }
  }

  /** v: 0 = under water, 1 = standing. hover: pointer x in local units, or null. */
  update(v: number, hover: number | null, dt: number, t: number) {
    const n = this.letters.length;
    this.group.visible = v > 0.001;
    if (!this.group.visible) return;
    const depth = this.height + 1.2;
    for (let i = 0; i < n; i++) {
      const L = this.letters[i];
      const stagger = (i / Math.max(1, n - 1)) * 0.45;
      const q = Math.min(1, Math.max(0, (v - stagger) / 0.55));
      const e = 1 - Math.pow(1 - q, 3);
      const want = hover === null ? 0 : 0.34 * Math.exp(-Math.pow((hover - L.x) / 0.85, 2));
      L.vel += ((want - L.lift) * 60 - L.vel * 7) * dt;
      L.lift += L.vel * dt;
      const bob = this.solid ? 0 : Math.sin(t * 0.7 + i * 0.6) * 0.018;
      L.mesh.position.y = L.mesh.userData.y - (1 - e) * depth + L.lift + bob;
      L.mesh.rotation.x = -L.lift * 0.12;
    }
  }
}
