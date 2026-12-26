import * as THREE from "three";
import { createStage, fitInside } from "./stage";

const HOURS = 24;
const DAYS = 7;
const STEP_X = 0.36;
const STEP_Z = 0.5;
const SIZE_X = 0.29;
const SIZE_Z = 0.4;
const TOP = 1.75;

type SkylineOptions = {
  canvas: HTMLCanvasElement;
  tooltip: HTMLElement;
  /** [data-hour] and [data-day] elements that are kept next to their row. */
  labels: HTMLElement[];
  /** Page views, grid[day][hour]. */
  grid: number[][];
  color: string;
  onHover: (cell: { day: number; hour: number } | null) => void;
};

/** Dark solids with a crisp outline of constant width, like the parts of the laptop. */
function createOutlined() {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 tint;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vLight;
      void main() {
        vUv = uv;
        vTint = tint;
        vLight = abs(normal.y) > 0.5 ? 1.0 : abs(normal.z) > 0.5 ? 0.62 : 0.4;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vLight;
      void main() {
        vec2 toEdge = min(vUv, 1.0 - vUv) / fwidth(vUv);
        float edge = 1.0 - smoothstep(0.7, 1.7, min(toEdge.x, toEdge.y));
        vec3 face = mix(vec3(0.012), vTint, 0.42) * vLight;
        gl_FragColor = vec4(mix(face, vTint, edge), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Page views by weekday and hour as a small city: the busier the hour, the taller the block. */
export function createSkyline({ canvas, tooltip, labels, grid, color, onHover }: SkylineOptions) {
  const max = Math.max(1, ...grid.flat());
  const stage = createStage({
    canvas,
    fieldOfView: 22,
    distance: 20,
    yaw: [-0.5, 0.28],
    pitch: [-0.28, 0.4],
    onResize: fit,
    onFrame,
  });
  const { scene, camera, pointer, size, still } = stage;

  const accent = new THREE.Color(color);
  const quiet = new THREE.Color("#3f3b36");
  const cells = Array.from({ length: DAYS * HOURS }, (_, i) => {
    const day = Math.floor(i / HOURS);
    const hour = i % HOURS;
    const share = grid[day][hour] / max;
    return {
      day,
      hour,
      x: (hour - (HOURS - 1) / 2) * STEP_X,
      z: (day - (DAYS - 1) / 2) * STEP_Z,
      height: 0.05 + share * TOP,
      tint: grid[day][hour] ? quiet.clone().lerp(accent, 0.3 + 0.7 * share) : quiet,
    };
  });

  const box = new THREE.BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const tints = new THREE.InstancedBufferAttribute(new Float32Array(cells.length * 3), 3);
  cells.forEach((cell, i) => cell.tint.toArray(tints.array, i * 3));
  box.setAttribute("tint", tints);
  const blocks = new THREE.InstancedMesh(box, createOutlined(), cells.length);
  blocks.frustumCulled = false;

  const plateGeometry = new THREE.BoxGeometry(1, 1, 1);
  plateGeometry.setAttribute("tint", new THREE.InstancedBufferAttribute(new Float32Array([0.1, 0.09, 0.08]), 3));
  const plate = new THREE.InstancedMesh(plateGeometry, createOutlined(), 1);
  const plateSize = new THREE.Vector3(HOURS * STEP_X + 0.24, 0.12, DAYS * STEP_Z + 0.24);
  plate.setMatrixAt(0, new THREE.Matrix4().makeScale(plateSize.x, plateSize.y, plateSize.z).setPosition(0, -0.065, 0));

  const turn = new THREE.Group();
  turn.add(plate, blocks);
  const root = new THREE.Group();
  root.add(turn);
  scene.add(root);

  /* --- layout --- */
  // Narrow boxes look down from higher up, which leaves more height for the labels.
  const rest = { yaw: -0.36, pitch: 0.56 };
  function fit() {
    Object.assign(rest, size.width > 560 ? { yaw: -0.36, pitch: 0.56 } : { yaw: -0.68, pitch: 0.82 });
    turn.rotation.y = rest.yaw;
    root.rotation.x = rest.pitch;
    const [x, z] = [plateSize.x / 2, plateSize.z / 2];
    const corners = [-x, x].flatMap((a) => [-z, z].flatMap((b) => [-0.12, TOP * 0.8].map((y) => new THREE.Vector3(a, y, b))));
    turn.updateMatrix();
    const points = corners.map((corner) => corner.applyMatrix4(turn.matrix));
    const wide = size.width > 560;
    fitInside(stage, root, points, {
      left: wide ? 20 : 6,
      right: size.width - (wide ? 62 : 34),
      top: 8,
      bottom: size.height - 36,
    });
  }

  /* --- frame --- */
  const matrix = new THREE.Matrix4();
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector3();
  const white = new THREE.Color("#f6f3ee");
  let hovered = -1;
  let grow = still ? 1 : 0;
  let settled = false;

  function raise() {
    cells.forEach((cell, i) => {
      // A wave from the early hours of Monday outwards.
      const t = Math.min(1, Math.max(0, grow * 2.1 - (cell.hour + cell.day * 1.6) / 32));
      const height = Math.max(0.02, cell.height * (1 - (1 - t) ** 3));
      matrix.makeScale(SIZE_X, height, SIZE_Z).setPosition(cell.x, 0, cell.z);
      blocks.setMatrixAt(i, matrix);
    });
    blocks.instanceMatrix.needsUpdate = true;
    if (grow === 1) {
      settled = true;
      blocks.computeBoundingSphere();
    }
  }

  function hover(next: number) {
    if (next === hovered) return;
    if (hovered >= 0) cells[hovered].tint.toArray(tints.array, hovered * 3);
    if (next >= 0) white.toArray(tints.array, next * 3);
    tints.needsUpdate = true;
    hovered = next;
    onHover(next >= 0 ? { day: cells[next].day, hour: cells[next].hour } : null);
  }

  function put(element: HTMLElement, x: number, y: number, z: number) {
    const at = stage.toScreen(turn.localToWorld(point.set(x, y, z)));
    element.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }

  function onFrame({ dt }: { dt: number }) {
    if (!settled) {
      grow = Math.min(1, grow + dt / 1.5);
      raise();
    }
    turn.rotation.y = rest.yaw + pointer.yaw;
    root.rotation.x = rest.pitch + pointer.pitch;
    root.updateMatrixWorld(true);

    if (settled) {
      if (pointer.at && !(pointer.down && pointer.dragged)) {
        ray.setFromCamera(pointer.at, camera);
        hover(ray.intersectObject(blocks)[0]?.instanceId ?? -1);
      } else {
        hover(-1);
      }
    }

    const front = plateSize.z / 2 + 0.16;
    const side = plateSize.x / 2 + 0.16;
    for (const label of labels) {
      const { hour, day } = label.dataset;
      if (hour) put(label, cells[Number(hour)].x, -0.12, front);
      else if (day) put(label, side, -0.12, cells[Number(day) * HOURS].z);
    }
    if (hovered >= 0) put(tooltip, cells[hovered].x, cells[hovered].height, cells[hovered].z);
  }

  raise();
  stage.start();
  return { dispose: stage.dispose };
}
