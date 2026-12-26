import {
  BoxGeometry, Color, FogExp2, Group, HemisphereLight, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Scene, SpotLight,
  Vector3, type Texture,
} from "three";
import { beam, canvas, gloss, letterMaterials, screen, shadows, studio, sun, type Kit, type WorldSet } from "../kit";
import { Word } from "../letters";
import { smooth } from "../noise";

/** More work: a quiet gallery. Every frame is a real capture, except the one model that has no screen. */
export function makeGallery(kit: Kit): WorldSet {
  const scene = new Scene();
  scene.background = new Color("#cfc6b8");
  scene.fog = new FogExp2("#cfc6b8", 0.008);
  scene.environment = studio(kit.renderer, "#f3ece0", "#8d7f6d", [
    { at: [0, 15, 2], size: [24, 3], color: "#fff8ea", power: 6 },
    { at: [-16, 8, 8], size: [5, 10], color: "#fff1da", power: 3 },
    { at: [16, 8, 6], size: [5, 10], color: "#e3efff", power: 3 },
  ]);
  scene.environmentIntensity = 0.5;
  scene.add(new HemisphereLight("#fff8ec", "#b3a48f", 0.8), sun("#fff0d6", 1.6, [-11, 15, 11], [0, 1, -3], 16, kit.small ? 1024 : 2048));

  const floor = new Mesh(new PlaneGeometry(80, 46), new MeshStandardMaterial({
    map: kit.tex("/tex/concrete_floor_diff.webp", { repeat: [8, 5], color: true }), normalMap: kit.tex("/tex/concrete_floor_nor_gl.webp", { repeat: [8, 5] }), color: "#d8cfc3", roughness: 0.4,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -1;
  floor.receiveShadow = true;
  scene.add(floor);
  gloss(floor, { res: kit.small ? 512 : 1024, strength: 0.7, blur: 2.6, bump: 0.03, fresnel: 0.6 });
  const wallMat = new MeshStandardMaterial({ normalMap: kit.tex("/tex/concrete_wall_nor_gl.webp", { repeat: [6, 2] }), color: "#ddd3c3", roughness: 0.95 });
  const wall = new Mesh(new PlaneGeometry(80, 22), wallMat);
  wall.position.set(0, 11, -7);
  wall.receiveShadow = true;
  const skirting = new Mesh(new BoxGeometry(80, 0.3, 0.12), new MeshStandardMaterial({ color: "#4d443a", roughness: 0.6 }));
  skirting.position.set(0, 0.15, -6.94);
  scene.add(wall, skirting);

  const tones = canvas(1440, 900, (c) => {
    c.fillStyle = "#f6efe6";
    c.fillRect(0, 0, 1440, 900);
    ["#5b3a29", "#c68d63", "#edc7a4"].forEach((h, i) => {
      c.fillStyle = h;
      c.beginPath();
      c.arc(390 + i * 330, 380, 215, 0, 7);
      c.globalAlpha = 0.93;
      c.fill();
    });
    c.globalAlpha = 1;
    c.fillStyle = "#33241c";
    c.font = `600 92px ${kit.font}`;
    c.textAlign = "center";
    c.fillText("dark, light, fair", 720, 740);
    c.font = `500 46px ${kit.font}`;
    c.fillText("79.05% on 210 test images", 720, 815);
  });
  const pics: Texture[] = [
    kit.tex("/work/keepalive.webp", { color: true }), kit.tex("/work/finance.webp", { color: true }), tones, kit.tex("/work/veyra.webp", { color: true }), kit.tex("/work/organiser.webp", { color: true }),
  ];
  const black = new MeshPhysicalMaterial({ color: "#17130f", roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const FW = 4.5;
  const frames = pics.map((map, i) => {
    const g = new Group();
    const h = FW * 0.625;
    g.add(new Mesh(new BoxGeometry(FW + 0.34, h + 0.34, 0.22), black));
    const s = screen(map, FW, h, 0.9);
    s.position.z = 0.12;
    g.add(s);
    shadows(g);
    s.castShadow = false;
    const x = (i - 2) * 5.15;
    g.position.set(x, 5.7, -6.7);
    scene.add(g);
    const l = new SpotLight("#ffe9c6", 90, 16, 0.5, 0.75, 1.7);
    l.position.set(x, 11.4, -2.6);
    l.target.position.set(x, 5.3, -6.8);
    scene.add(l, l.target);
    const b = beam(new Vector3(x, 11.4, -3), new Vector3(x, 4, -6.6), 0.15, 1.9, "#fff0d0", 0.1);
    scene.add(b.mesh);
    const can = new Mesh(new BoxGeometry(0.4, 0.7, 0.4), black);
    can.position.set(x, 11.6, -2.7);
    can.rotation.x = 0.55;
    scene.add(can);
    return { g, l, power: 1, x };
  });
  const rail = new Mesh(new BoxGeometry(40, 0.14, 0.2), black);
  rail.position.set(0, 12.05, -2.8);
  scene.add(rail);

  const word = new Word("More work", ["More", "work"], 13.4, 3.9, 0, letterMaterials("#1d1713", "#d5421b", { rough: 0.3, coat: 0.9 }));
  scene.add(word.group);
  const focus = new Vector3(0, 5.6, -6);
  let lit = -1;

  return {
    scene, word, focus, radius: 0, bloom: 0.08, exposure: 0.96,
    rig: { r: 15, h: 2.4, look: 3.2 },
    narrowRig: { r: 17, h: 3, look: 3.4 },
    narrowLift: 0,
    fit(h, _vw, narrow) {
      frames.forEach((f, i) => {
        // Narrow screens hang them two by two
        const col = i % 2 ? 1 : -1;
        const x = narrow ? (i === 4 ? 0 : col * 2.2) : (i - 2) * 5.15;
        const y = narrow ? h + 1.55 + (2 - Math.floor(i / 2)) * 2.75 : 5.7;
        f.g.position.set(x, y, -6.7);
        f.g.scale.setScalar(narrow ? 0.84 : 1);
        f.l.position.x = f.l.target.position.x = x;
        f.l.target.position.y = y - 0.4;
      });
    },
    // Pointing at a project in the list turns its lamp up
    highlight(i: number | null) {
      lit = i ?? -1;
    },
    update({ dt, v }) {
      frames.forEach((f, i) => {
        const want = (lit < 0 ? 1 : lit === i ? 2.4 : 0.35) * smooth(0.1 + i * 0.1, 0.5 + i * 0.1, v);
        f.power += (want - f.power) * (1 - Math.exp(-dt * 7));
        f.l.intensity = 90 * f.power;
        f.g.position.z = -6.7 + (lit === i ? 0.4 : 0) * f.power * 0.4;
      });
    },
  };
}
