import * as THREE from "three";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { COLORS, type StopKind } from "./config";
import type { Laptop } from "./model";

/*
 * How the laptop is posed. Shared by the public page (scene.ts) and the live
 * previews in the admin panel (src/lib/admin3d/laptop.ts).
 */

const batteryColor = new THREE.Color(COLORS.education);

/**
 * Everything the scroll timeline animates. Offsets are in model units, angles in
 * radians. Position and size are not part of a pose: `frameStops` fits every pose
 * into the free space of the current window.
 */
export const REST = {
  yaw: 0, pitch: 0.2, roll: 0,
  /** Opening angle of the lid. */
  lid: 1.86,
  // How far each part is pulled out of the body.
  base: 0, battery: 0, board: 0, keys: 0, lift: 0, shell: 0,
  /** Deck, keyboard and lid moving away together. */
  topY: 0, topZ: 0,
  // How strongly each part shows its section's colour.
  glowBattery: 0, glowBoard: 0, glowKeys: 0, glowPanel: 1,
  /** Leader lines. */
  tags: 0,
};
export type Pose = typeof REST;

export const POSES: Record<Exclude<StopKind, "project">, Pose> = {
  home: {
    ...REST, yaw: -0.6, pitch: 0.46, roll: 0.05, lid: 1.95,
    base: -1.8, battery: -1.25, board: -0.6, keys: 0.42, lift: 0.45, shell: 0.7,
    glowBattery: 1, glowBoard: 1, glowKeys: 1, tags: 1,
  },
  about: { ...REST, yaw: -0.42, pitch: 0.2 },
  skills: { ...REST, yaw: -0.2, pitch: 0.92, lid: 1.62, glowKeys: 1, glowPanel: 0 },
  // The closed upper half is lifted off to show what is inside.
  process: {
    ...REST, yaw: 0.26, pitch: 0.86, lid: 0.02, topY: 1.5, topZ: -3.3,
    board: 0.55, battery: -0.12, base: -0.5, glowBoard: 1, glowPanel: 0,
  },
  education: {
    ...REST, yaw: -0.3, pitch: 0.62, lid: 0.02, topY: 2.5, topZ: -2.9,
    board: -0.08, battery: 0.1, base: -0.35, glowBattery: 1, glowPanel: 0,
  },
  contact: { ...REST, yaw: -0.46, pitch: 0.24, lid: 1.9 },
};
export const PROJECT_ANGLES = [[-0.42, 0.16], [0.36, 0.1], [-0.3, 0.24], [0.42, 0.12], [-0.36, 0.2], [0.3, 0.1]];

/** Puts every part where the current pose wants it. `spread` 0 = assembled, 1 = as posed. */
export function arrangeParts(model: Laptop, pose: Pose, spread: number, time: number) {
  const float = (phase: number) => Math.sin(time * 1.1 + phase) * 0.045 * pose.tags;

  model.base.position.y = pose.base * spread;
  model.battery.position.y = 0.105 + pose.battery * spread + float(1);
  model.board.position.y = 0.11 + pose.board * spread + float(2);
  model.top.position.set(0, 0.3 + pose.topY, pose.topZ);
  model.keyboard.position.y = 0.02 + pose.keys * spread + float(3);
  model.lid.position.set(0, 0.12 + pose.lift * spread, -2.02 - pose.lift * 0.25 * spread);
  // The laptop starts half closed and opens as it comes apart.
  model.lid.rotation.x = Math.PI / 2 - (pose.lid * spread + 1.2 * (1 - spread));
  model.shell.position.z = -pose.shell * spread;

  model.keys.forEach((key, k) => {
    const { group, home, away, o, press } = key;
    group.position.lerpVectors(home, away, o);
    group.position.y += Math.sin(o * Math.PI) * 0.9 - press * 0.35 * (0.3 + o);
    group.rotation.y = Math.sin(o * Math.PI) * (k % 2 ? 1.2 : -1.2);
    group.scale.setScalar(1 + o * 1.62);
    const wave = (0.5 + 0.5 * Math.sin(time * 2.2 - k * 0.62)) ** 4;
    key.fill.emissiveIntensity = (0.1 + 0.3 * o * wave + press * 0.8) * (0.3 + pose.glowKeys * 0.7);
    key.label.opacity = 0.35 + 0.65 * pose.glowKeys;
  });
  model.modules.forEach((chip, k) => {
    const wave = Math.max(0, Math.sin(time * 1.5 - k * 0.75)) ** 6;
    chip.group.position.y = 0.05 + chip.o * (0.42 + wave * 0.14);
    chip.fill.emissiveIntensity = pose.glowBoard * (0.12 + wave * 0.75);
    chip.label.opacity = 0.2 + 0.8 * pose.glowBoard;
  });
  model.cells.forEach((cell, k) => {
    const weight = 0.16 + 0.84 * pose.glowBattery;
    const charge = 0.12 + 0.88 * Math.min(1, Math.max(0, cell.o * 1.3 - 0.1));
    cell.group.position.set(cell.x, cell.o * (0.12 + k * 0.42), 1.08 - cell.o * k * 0.16);
    cell.bar.scale.x = charge * (0.96 + 0.04 * Math.sin(time * 3 + k));
    cell.bar.material.color.copy(batteryColor).multiplyScalar(weight);
    cell.label.opacity = weight;
  });
  model.fans.forEach((fan, k) => (fan.rotation.y = time * (k ? -5 : 5)));
}

/** Corners of every part's bounding box, relative to `root`. */
export function outline(root: THREE.Object3D): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const toRoot = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  root.traverse((part) => {
    // Outlines (LineSegments2) follow the solids they belong to.
    if (!(part instanceof THREE.Mesh) || part instanceof LineSegments2) return;
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    const { min, max } = part.geometry.boundingBox!;
    toRoot.multiplyMatrices(inverse, part.matrixWorld);
    for (const x of [min.x, max.x])
      for (const y of [min.y, max.y])
        for (const z of [min.z, max.z]) points.push(new THREE.Vector3(x, y, z).applyMatrix4(toRoot));
  });
  return points;
}

/** Soft light behind the laptop, tinted with the current section's colour. */
export function createGlow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, "rgba(255,255,255,.5)");
  gradient.addColorStop(0.4, "rgba(255,255,255,.16)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const material = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(17, 13), material);
  mesh.position.z = -6;
  return mesh;
}

/** Frees every geometry, material and texture under `root`. */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    for (const material of [object.material].flat()) {
      (material as THREE.MeshBasicMaterial).map?.dispose();
      material.dispose();
    }
  });
}
