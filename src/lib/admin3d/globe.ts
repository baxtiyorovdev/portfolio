import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { createGlow } from "@/lib/laptop/pose";
import { createStage } from "./stage";
import { COUNTRY_CENTERS, LAND_ROWS, LAND_STEP, LAND_TOP } from "./world";

const RADIUS = 2;
const DISTANCE = 12.2;
const LAND = new THREE.Color("#6f695f");
const RAD = Math.PI / 180;
/** Where the site is made: every arc ends in Qarshi. */
const HOME = [38.86, 65.79] as const;

export type GlobeCountry = { code: string; views: number };

type GlobeOptions = {
  canvas: HTMLCanvasElement;
  /** Element that follows the tip of the active country's column. */
  tag: HTMLElement;
  countries: GlobeCountry[];
  color: string;
  /** Called when the pointer picks a country on the globe. */
  onPick: (code: string) => void;
};

/** Longitude 0 faces +z, longitude 90°E faces +x. */
function place(lat: number, lon: number, radius = RADIUS) {
  const flat = Math.cos(lat * RAD) * radius;
  return new THREE.Vector3(flat * Math.sin(lon * RAD), Math.sin(lat * RAD) * radius, flat * Math.cos(lon * RAD));
}

const CENTERS = new Map(
  COUNTRY_CENTERS.split(" ").map((entry) => [entry.slice(0, 2), entry.slice(2).split(",").map(Number) as [number, number]]),
);

function landDots() {
  const dots: { position: THREE.Vector3; code: string }[] = [];
  LAND_ROWS.split("/").forEach((row, r) => {
    const lat = LAND_TOP - r * LAND_STEP;
    const count = Math.round((360 / LAND_STEP) * Math.cos(lat * RAD));
    let i = 0;
    for (const [, code, run] of row.matchAll(/(\.|--|[A-Z]{2})(\d+)/g)) {
      const end = i + Number(run);
      if (code === ".") i = end;
      for (; i < end; i++) dots.push({ position: place(lat, -180 + ((i + 0.5) * 360) / count), code });
    }
  });
  return dots;
}

/**
 * Dotted globe. Countries with visits light up and carry a column whose height is
 * proportional to their page views; arcs run from them to the site's home town.
 */
export function createGlobe({ canvas, tag, countries, color, onPick }: GlobeOptions) {
  const accent = new THREE.Color(color);
  const max = Math.max(1, ...countries.map((country) => country.views));
  const views = new Map(countries.map((country) => [country.code, country.views]));

  const stage = createStage({
    canvas,
    fieldOfView: 26,
    distance: DISTANCE,
    pitch: [-0.9, 0.9],
    onResize() {
      // Step back in narrow boxes, so the whole globe stays in view.
      stage.camera.position.z = DISTANCE * Math.max(1, 1.22 / stage.camera.aspect);
      stage.camera.updateMatrixWorld();
    },
    onFrame,
  });
  const { scene, camera, pointer, size, still } = stage;

  const tilt = new THREE.Group();
  const globe = new THREE.Group();
  tilt.add(globe);
  scene.add(tilt);

  const glow = createGlow();
  glow.material.color.copy(accent);
  glow.material.opacity = 0.2;
  glow.scale.setScalar(0.72);
  glow.position.z = -3;
  scene.add(glow);

  // Hides the far side.
  tilt.add(new THREE.Mesh(new THREE.SphereGeometry(RADIUS * 0.985, 64, 48), new THREE.MeshBasicMaterial({ color: 0x191715 })));

  // --- Outline, always facing the camera: the silhouette of a sphere seen in perspective.
  const lineMaterial = (value: THREE.ColorRepresentation, linewidth: number, opacity = 1) =>
    new LineMaterial({ color: value, linewidth, transparent: true, opacity });
  {
    const d = camera.position.z;
    const r = (RADIUS * d) / Math.sqrt(d * d - RADIUS * RADIUS);
    const points = Array.from({ length: 129 }, (_, i) => {
      const angle = (i / 128) * Math.PI * 2;
      return [Math.cos(angle) * r, Math.sin(angle) * r, 0];
    }).flat();
    scene.add(new Line2(new LineGeometry().setPositions(points), lineMaterial(0x8f897e, 1.5)));
  }

  // --- Measuring ring around the globe: a tick every 5 degrees, longer every 30.
  const ring = new THREE.Group();
  {
    const inner = RADIUS * 1.3;
    const ticks: number[] = [];
    for (let i = 0; i < 72; i++) {
      const angle = (i / 72) * Math.PI * 2;
      const outer = inner + (i % 6 ? 0.06 : 0.16);
      ticks.push(Math.cos(angle) * inner, 0, Math.sin(angle) * inner, Math.cos(angle) * outer, 0, Math.sin(angle) * outer);
    }
    const circle = Array.from({ length: 145 }, (_, i) => {
      const angle = (i / 144) * Math.PI * 2;
      return [Math.cos(angle) * inner, 0, Math.sin(angle) * inner];
    }).flat();
    ring.add(
      new LineSegments2(new LineSegmentsGeometry().setPositions(ticks), lineMaterial(0x6b655b, 1.2)),
      new Line2(new LineGeometry().setPositions(circle), lineMaterial(0x57524a, 1)),
    );
    const holder = new THREE.Group();
    holder.rotation.set(0.32, 0, -0.38);
    holder.add(ring);
    scene.add(holder);
  }

  // --- Land
  {
    const dots = landDots();
    const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0165, 7), new THREE.MeshBasicMaterial(), dots.length);
    const helper = new THREE.Object3D();
    const tint = new THREE.Color();
    dots.forEach(({ position, code }, i) => {
      helper.position.copy(position);
      helper.lookAt(position.x * 2, position.y * 2, position.z * 2);
      const share = (views.get(code) ?? 0) / max;
      helper.scale.setScalar(share ? 1.35 : 1);
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
      mesh.setColorAt(i, share ? tint.copy(LAND).lerp(accent, 0.45 + 0.55 * Math.sqrt(share)) : LAND);
    });
    globe.add(mesh);
  }

  // --- One column per country, plus an arc to the home town
  const up = new THREE.Vector3(0, 1, 0);
  const home = place(HOME[0], HOME[1]);
  const columns = countries.flatMap((country) => {
    const center = CENTERS.get(country.code);
    if (!center) return [];
    const base = place(center[0], center[1]);
    const normal = base.clone().normalize();
    const height = (0.95 * country.views) / max;

    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), new THREE.MeshBasicMaterial({ color: accent }));
    column.geometry.translate(0, 0.5, 0);
    column.position.copy(base);
    column.quaternion.setFromUnitVectors(up, normal);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), new THREE.MeshBasicMaterial({ color: accent }));
    const wave = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1, 40),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    wave.position.copy(base).multiplyScalar(1.004);
    wave.lookAt(base.clone().multiplyScalar(2));
    globe.add(column, head, wave);

    let arc: THREE.QuadraticBezierCurve3 | null = null;
    let packet: THREE.Mesh | null = null;
    const distance = base.distanceTo(home);
    if (distance > 0.4) {
      const middle = base.clone().add(home).normalize().multiplyScalar(RADIUS + distance * 0.42);
      arc = new THREE.QuadraticBezierCurve3(base, middle, home);
      const points = arc.getPoints(48).flatMap((point) => point.toArray());
      globe.add(new Line2(new LineGeometry().setPositions(points), lineMaterial(accent, 1.2, 0.38)));
      packet = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), new THREE.MeshBasicMaterial({ color: 0xf6f3ee }));
      globe.add(packet);
    }
    return [{ code: country.code, center, normal, base, height, column, head, wave, arc, packet, phase: Math.random() }];
  });

  /* --- turning towards a country --- */
  const facing = { yaw: -HOME[1] * RAD, pitch: 0.42 };
  const goal = { ...facing };
  let active = columns[0]?.code ?? null;
  let grow = still ? 1 : 0;

  function focus(code: string) {
    const column = columns.find((item) => item.code === code);
    active = code;
    if (!column) return;
    // Slightly off centre, so columns are seen from the side instead of from above.
    const yaw = (-column.center[1] - 22) * RAD - pointer.yaw;
    goal.yaw = yaw + Math.round((facing.yaw - yaw) / (Math.PI * 2)) * Math.PI * 2;
    goal.pitch = column.center[0] * RAD * 0.55;
    pointer.pitch = 0;
  }
  if (active) {
    focus(active);
    facing.yaw = goal.yaw - (still ? 0 : 1.5);
    facing.pitch = goal.pitch;
  }

  const world = new THREE.Vector3();
  const toCamera = new THREE.Vector3();
  const isInFront = (column: (typeof columns)[number]) => {
    world.copy(column.normal).transformDirection(globe.matrixWorld);
    column.base.clone().applyMatrix4(globe.matrixWorld);
    toCamera.copy(camera.position).sub(column.base.clone().applyMatrix4(globe.matrixWorld)).normalize();
    return world.dot(toCamera) > 0.05;
  };
  const tip = (column: (typeof columns)[number]) => column.head.getWorldPosition(new THREE.Vector3());

  function pick() {
    if (!pointer.at || pointer.down) return;
    const x = ((pointer.at.x + 1) / 2) * size.width;
    const y = ((1 - pointer.at.y) / 2) * size.height;
    let best: { code: string; distance: number } | null = null;
    for (const column of columns) {
      if (!isInFront(column)) continue;
      const at = stage.toScreen(tip(column));
      const distance = Math.hypot(at.x - x, at.y - y);
      if (distance < 26 && (!best || distance < best.distance)) best = { code: column.code, distance };
    }
    if (best && best.code !== active) {
      active = best.code;
      onPick(best.code);
    }
  }

  function onFrame({ time, dt }: { time: number; dt: number }) {
    const ease = still ? 1 : 1 - Math.exp(-dt * 3.2);
    facing.yaw += (goal.yaw - facing.yaw) * ease;
    facing.pitch += (goal.pitch - facing.pitch) * ease;
    grow = Math.min(1, grow + dt / 1.6);

    globe.rotation.y = facing.yaw + pointer.yaw + Math.sin(time * 0.22) * 0.16;
    tilt.rotation.x = Math.max(-1.2, Math.min(1.2, facing.pitch + pointer.pitch));
    ring.rotation.y = time * 0.05;
    tilt.updateMatrixWorld(true);

    columns.forEach((column, i) => {
      const t = Math.min(1, Math.max(0, grow * 1.8 - i * 0.06));
      const height = Math.max(0.03, column.height * (1 - (1 - t) ** 3));
      column.column.scale.y = height;
      column.head.position.copy(column.normal).multiplyScalar(RADIUS + height);
      column.head.scale.setScalar(column.code === active ? 1.6 : 1);
      const beat = still ? 0.5 : (time * 0.45 + column.phase) % 1;
      column.wave.scale.setScalar(0.05 + beat * (column.code === active ? 0.32 : 0.16));
      (column.wave.material as THREE.MeshBasicMaterial).opacity = (1 - beat) * 0.8;
      if (column.arc && column.packet) column.packet.position.copy(column.arc.getPoint((time * 0.16 + column.phase) % 1));
    });
    pick();

    const column = columns.find((item) => item.code === active);
    if (column && isInFront(column)) {
      const at = stage.toScreen(tip(column));
      // Right of the column, or left of it where there is no room.
      const labelWidth = (tag.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
      const right = at.x + 12;
      const left = right + labelWidth > size.width ? at.x - 12 - labelWidth : right;
      const x = Math.max(4, Math.min(left, size.width - labelWidth - 4));
      tag.style.transform = `translate(${x}px, ${Math.max(76, at.y)}px)`;
      tag.style.opacity = "1";
    } else {
      tag.style.opacity = "0";
    }
  }

  stage.start();
  return { focus, dispose: stage.dispose };
}
