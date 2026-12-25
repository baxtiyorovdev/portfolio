import * as THREE from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { COLORS, type LaptopParts } from "./config";

/*
 * The laptop, drawn entirely in code: every part is a dark solid with a crisp
 * outline. Units are arbitrary (the body is 6.2 wide); y points up, the hinge
 * runs along the back edge.
 */

export const NEUTRAL = new THREE.Color("#8f897e");
export const SCREEN_SIZE = [1120, 672] as const;
const W = 6.2;
const D = 4.2;
const LID = 3.95;
const TAU = Math.PI * 2;

const line = (color: THREE.ColorRepresentation, linewidth = 1.5) =>
  new LineMaterial({ color, linewidth, transparent: true });

const fill = (color: number, options: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.25,
    // Push faces back a touch so the outlines never z-fight with them.
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 1.5,
    ...options,
  });

/** Mesh + outline of its hard edges. */
function solid(geometry: THREE.BufferGeometry, material: THREE.Material, outline: LineMaterial) {
  const edges = new THREE.EdgesGeometry(geometry, 30);
  const lines = new LineSegmentsGeometry().fromEdgesGeometry(edges);
  edges.dispose();
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, material), new LineSegments2(lines, outline));
  return group;
}

function roundRect<T extends THREE.Path>(path: T, w: number, h: number, radius: number, cx = 0, cy = 0): T {
  const r = Math.min(radius, w / 2, h / 2);
  const x = cx - w / 2;
  const y = cy - h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + h - r);
  path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  path.lineTo(x + r, y + h);
  path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + r);
  path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
const shape = (w: number, h: number, r: number, cx = 0, cy = 0) => roundRect(new THREE.Shape(), w, h, r, cx, cy);
const hole = (w: number, h: number, r: number, cx = 0, cy = 0) => roundRect(new THREE.Path(), w, h, r, cx, cy);

/** Extrudes a shape into a slab lying on XZ, growing upwards (shape y becomes -z). */
function slab(s: THREE.Shape, height: number, x = 0, y = 0, z = 0, curveSegments = 6) {
  const geometry = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(x, y, z);
  return geometry;
}

function cylinder(r: number, h: number, x: number, y: number, z: number, segments = 32) {
  const geometry = new THREE.CylinderGeometry(r, r, h, segments);
  geometry.translate(x, y + h / 2, z);
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  return flat;
}


/** Text printed flat on a part. `scale` is the texture's resolution in pixels per unit. */
function label(text: string, w: number, d: number, color: string, size: number, font: string, scale = 440) {
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = d * scale;
  // Rasterize on the CPU: text drawn on the GPU can reach WebGL with holes in its letters.
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  let px = size * scale;
  ctx.font = `700 ${px}px ${font}`;
  px *= Math.min(1, (canvas.width * 0.9) / ctx.measureText(text).width);
  ctx.font = `700 ${px}px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, canvas.height * 0.53);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    // Always wins against the surface it is printed on.
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return { mesh, material };
}

export type Key = {
  group: THREE.Group;
  fill: THREE.MeshStandardMaterial;
  label: THREE.MeshBasicMaterial;
  home: THREE.Vector3;
  /** Where the key hovers in the skills section. */
  away: THREE.Vector3;
  /** 0 = in the keyboard, 1 = floating. Animated by the timeline. */
  o: number;
  /** Press amount, animated on click. */
  press: number;
};
export type Module = {
  group: THREE.Group;
  fill: THREE.MeshStandardMaterial;
  label: THREE.MeshBasicMaterial;
  o: number;
};
export type Cell = {
  group: THREE.Group;
  bar: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  label: THREE.MeshBasicMaterial;
  x: number;
  o: number;
};

export function buildLaptop(parts: LaptopParts, screenTexture: THREE.Texture, font: string) {
  const lines = {
    base: line(NEUTRAL),
    battery: line(COLORS.education),
    board: line(COLORS.process),
    deck: line(NEUTRAL),
    keys: line(NEUTRAL, 1.2),
    skillKeys: line(COLORS.skills, 1.8),
    lid: line(NEUTRAL),
    panel: line(COLORS.home, 1.8),
  };
  const body = fill(0x211f1d);
  const part = fill(0x2b2826);
  const dark = fill(0x121110);

  // --- Bottom plate: vents, rim, feet and screws
  const base = new THREE.Group();
  {
    const plate = shape(W, D, 0.34);
    for (let i = 0; i < 13; i++) plate.holes.push(hole(0.1, 0.75, 0.05, -1.5 + i * 0.25, 1.25));
    const rim = shape(W - 0.06, D - 0.06, 0.32);
    rim.holes.push(hole(W - 0.3, D - 0.3, 0.22));
    const small: THREE.BufferGeometry[] = [];
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        small.push(cylinder(0.2, 0.09, x * 2.55, -0.09, z * 1.6), cylinder(0.07, 0.03, x * 2.85, 0.1, z * 1.85, 12));
      }
    base.add(
      solid(slab(plate, 0.1), body, lines.base),
      solid(slab(rim, 0.16, 0, 0.1), body, lines.base),
      solid(mergeGeometries(small), part, lines.base),
    );
  }

  // --- Battery: one cell per school or course
  const battery = new THREE.Group();
  const cellPitch = Math.min(1.14, 5.7 / Math.max(1, parts.years.length));
  const cells: Cell[] = parts.years.map((year, i) => {
    const w = cellPitch - 0.08;
    const x = (i - (parts.years.length - 1) / 2) * cellPitch;
    const group = new THREE.Group();
    const text = label(year, w - 0.1, 0.8, COLORS.education, 0.46, font);
    text.mesh.position.set(0, 0.18, -0.18);
    const bar = new THREE.Mesh(
      slab(shape(w - 0.3, 0.1, 0.05), 0.02) as THREE.BufferGeometry,
      new THREE.MeshBasicMaterial({ color: COLORS.education, toneMapped: false }),
    );
    bar.position.set(0, 0.17, 0.5);
    group.add(
      solid(slab(shape(w, 1.55, 0.1), 0.17), part, lines.battery),
      solid(slab(shape(0.34, 0.09, 0.03), 0.11, 0, 0.03, -0.82), part, lines.battery),
      text.mesh,
      bar,
    );
    battery.add(group);
    return { group, bar, label: text.material, x, o: 0 };
  });

  // --- Board: fans, heat pipe, and one module per step of the work process. Everything stays
  // under 0.17 high, or it would stick out through the keyboard when the laptop is assembled.
  const board = new THREE.Group();
  const fans: THREE.Group[] = [];
  board.add(solid(slab(shape(5.8, 1.98, 0.12), 0.05, 0, 0, -0.86), fill(0x1b1922), lines.board));
  for (const x of [-2.3, 2.3]) {
    const ring = new THREE.Shape();
    ring.absarc(0, 0, 0.52, 0, TAU, false);
    const inner = new THREE.Path();
    inner.absarc(0, 0, 0.43, 0, TAU, false);
    ring.holes.push(inner);
    const blades: THREE.BufferGeometry[] = [cylinder(0.13, 0.1, 0, 0, 0, 24)];
    for (let i = 0; i < 11; i++) {
      const box = new THREE.BoxGeometry(0.27, 0.08, 0.02);
      box.translate(0.27, 0.05, 0);
      box.rotateY((i / 11) * TAU);
      blades.push(box.toNonIndexed());
      box.dispose();
    }
    const fan = solid(mergeGeometries(blades), part, lines.board);
    fan.position.set(x, 0.06, -1.25);
    fans.push(fan);
    board.add(solid(slab(ring, 0.12, x, 0.05, -1.25, 28), part, lines.board), fan);
  }
  {
    const path = [
      [-1.75, -1.3],
      [-1, -1.62],
      [0, -1.5],
      [1, -1.62],
      [1.75, -1.3],
    ].map(([x, z]) => new THREE.Vector3(x, 0.105, z));
    const pipe = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 40, 0.06, 8);
    const small: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 16; i++) small.push(slab(shape(0.1, 0.17, 0.01), 0.06, -1.35 + i * 0.18, 0.05, -1.02));
    for (const x of [-0.55, 0.55]) small.push(slab(shape(0.62, 0.44, 0.03), 0.1, x, 0.05, -1.27));
    board.add(
      new THREE.Mesh(pipe, fill(0x9a6a52, { metalness: 0.6, roughness: 0.35 })),
      solid(mergeGeometries(small), part, lines.board),
    );
  }
  const modulePitch = Math.min(1.12, 5.6 / Math.max(1, parts.steps.length));
  const modules: Module[] = parts.steps.map((step, i) => {
    const w = modulePitch - 0.14;
    const x = (i - (parts.steps.length - 1) / 2) * modulePitch;
    const group = new THREE.Group();
    const material = fill(0x2a2636, { emissive: COLORS.process, emissiveIntensity: 0 });
    const pins: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 7; k++)
      for (const z of [-1, 1]) pins.push(slab(shape(0.05, 0.08, 0.01), 0.05, (k / 6 - 0.5) * (w - 0.24), 0, z * 0.37));
    const text = label(step, w - 0.04, 0.5, "#ffffff", 0.2, font);
    text.mesh.position.y = 0.115;
    group.add(
      solid(slab(shape(w, 0.66, 0.07), 0.11), material, lines.board),
      solid(mergeGeometries(pins), part, lines.board),
      text.mesh,
    );
    group.position.set(x, 0.05, -0.36);
    board.add(group);
    if (i < parts.steps.length - 1) {
      const points: number[] = [];
      for (let k = -1; k < 2; k++) {
        points.push(x + w / 2, 0.062, -0.36 + k * 0.12, x + modulePitch - w / 2, 0.062, -0.36 + k * 0.12);
      }
      board.add(new LineSegments2(new LineSegmentsGeometry().setPositions(points), lines.board));
    }
    return { group, fill: material, label: text.material, o: 0 };
  });

  // --- Deck: key well, trackpad, hinges
  const deck = new THREE.Group();
  {
    const top = shape(W, D, 0.34);
    top.holes.push(hole(5.62, 2.12, 0.1, 0, 0.62), hole(2.1, 1.2, 0.1, 0, -1.27));
    const hinges = [-1.9, 1.9].map((x) => {
      const c = new THREE.CylinderGeometry(0.1, 0.1, 1.1, 18);
      c.rotateZ(Math.PI / 2);
      c.translate(x, 0.13, -2.02);
      return c;
    });
    deck.add(
      solid(slab(top, 0.1), body, lines.deck),
      solid(slab(shape(2.02, 1.12, 0.08), 0.07, 0, 0, 1.27), part, lines.deck),
      solid(slab(shape(5.6, 2.1, 0.1), 0.02, 0, 0, -0.62), dark, lines.deck),
      solid(mergeGeometries(hinges), part, lines.deck),
    );
  }

  // --- Keys: 4 × 11, up to ten of them carry a skill
  const keyboard = new THREE.Group();
  const keys: Key[] = [];
  {
    const slots = [1, 9, 14, 19, 23, 26, 31, 35, 40, 43].slice(0, parts.skills.length);
    const rows = Math.ceil(slots.length / 5);
    const blank: THREE.BufferGeometry[] = [];
    for (let n = 0; n < 44; n++) {
      const x = ((n % 11) - 5) * 0.5;
      const z = (Math.floor(n / 11) - 1.5) * 0.5 - 0.62;
      const cap = slab(shape(0.43, 0.43, 0.07), 0.13);
      const j = slots.indexOf(n);
      if (j < 0) {
        cap.translate(x, 0.04, z);
        blank.push(cap);
        continue;
      }
      const material = fill(0x1d2a3d, { emissive: COLORS.skills, emissiveIntensity: 0 });
      const text = label(parts.skills[j], 0.42, 0.42, "#ffffff", 0.13, font, 900);
      text.mesh.position.y = 0.135;
      const group = new THREE.Group();
      group.add(solid(cap, material, lines.skillKeys), text.mesh);
      keyboard.add(group);
      keys.push({
        group,
        fill: material,
        label: text.material,
        home: new THREE.Vector3(x, 0.04, z),
        away: new THREE.Vector3(((j % 5) - 2) * 1.24, 1.09, (Math.floor(j / 5) - (rows - 1) / 2) * 1.24 - 0.53),
        o: 0,
        press: 0,
      });
    }
    keyboard.add(solid(mergeGeometries(blank), part, lines.keys));
  }

  // --- Lid: outer shell, bezel, screen
  const lid = new THREE.Group();
  const shell = new THREE.Group();
  const panel = new THREE.Group();
  const lamp = new THREE.PointLight(0xffffff, 10, 7, 1.7);
  {
    const upright = (geometry: THREE.BufferGeometry, z: number) => {
      geometry.rotateX(Math.PI / 2);
      geometry.translate(0, LID / 2, z);
      return geometry;
    };
    // Seen from outside with the lid closed, so the slash leans the other way here.
    const mark = [
      [-0.75, 0.5], [-1.35, 0], [-1.35, 0], [-0.75, -0.5],
      [0.75, 0.5], [1.35, 0], [1.35, 0], [0.75, -0.5],
      [-0.2, 0.65], [0.2, -0.65],
    ].flatMap(([x, y]) => [x * 0.6, y * 0.6 + LID / 2, -0.25]);
    shell.add(
      solid(upright(slab(shape(W, LID, 0.3), 0.08), -0.16), body, lines.lid),
      new LineSegments2(new LineSegmentsGeometry().setPositions(mark), lines.lid),
    );

    const bezel = shape(W - 0.04, LID - 0.04, 0.28);
    bezel.holes.push(hole(5.72, 3.42, 0.08, 0, 0.08));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(5.76, 3.46), dark);
    back.position.set(0, LID / 2, -0.075);
    back.rotation.y = Math.PI;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(5.72, 3.42),
      new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false }),
    );
    screen.position.set(0, LID / 2 + 0.08, -0.055);
    screen.scale.setScalar(0.985);
    lamp.position.set(0, 1.6, 1.1);
    panel.add(solid(upright(slab(bezel, 0.09), -0.02), body, lines.panel), back, screen, lamp);
    lid.add(shell, panel);
  }

  const top = new THREE.Group();
  top.add(deck, keyboard, lid);
  const root = new THREE.Group();
  root.add(base, battery, board, top);

  return {
    root, base, battery, board, top, keyboard, lid, shell, panel, lamp, fans, cells, modules, keys, lines,
    /** Points the leader lines on the home page start from. */
    anchors: {
      projects: { object: panel, at: new THREE.Vector3(-W / 2, 2.9, 0) },
      skills: { object: keyboard, at: new THREE.Vector3(2.72, 0.12, -0.6) },
      process: { object: board, at: new THREE.Vector3(2.9, 0.05, -0.2) },
      education: { object: battery, at: new THREE.Vector3(2.8, 0.1, 1.1) },
    },
  };
}
export type Laptop = ReturnType<typeof buildLaptop>;
