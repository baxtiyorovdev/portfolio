import * as THREE from "three";

/*
 * What the 3D scenes of the admin panel have in common: a renderer that follows
 * the size of its box, sleeps off screen, lowers its resolution on slow devices
 * and can be turned by dragging.
 */

export type Frame = {
  /** Seconds since the start; stands still under prefers-reduced-motion. */
  time: number;
  dt: number;
};

type StageOptions = {
  canvas: HTMLCanvasElement;
  fieldOfView: number;
  distance: number;
  /** Turning limits for dragging, in radians: [min, max] around the resting angle. */
  yaw?: [number, number];
  pitch?: [number, number];
  /** Whether the scene swings back after the pointer is released. */
  springBack?: boolean;
  onResize?: () => void;
  onFrame: (frame: Frame) => void;
};

export type Stage = ReturnType<typeof createStage>;

/** Throws when WebGL is unavailable. */
export function createStage({
  canvas,
  fieldOfView,
  distance,
  yaw = [-Infinity, Infinity],
  pitch = [-0.6, 0.6],
  springBack = false,
  onResize,
  onFrame,
}: StageOptions) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const abort = new AbortController();
  const listen = { signal: abort.signal, passive: true };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fieldOfView, 1, 0.5, distance * 4);
  camera.position.z = distance;

  const size = { width: 0, height: 0 };
  let quality = 1;
  const pixelRatio = () => Math.max(1, Math.min(devicePixelRatio, 2) * quality);

  function measure() {
    size.width = canvas.clientWidth;
    size.height = canvas.clientHeight;
    if (!size.width || !size.height) return;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(size.width, size.height, false);
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    onResize?.();
  }

  /* --- pointer: hover position and drag --- */
  const pointer = {
    /** Normalized device coordinates, or null while the pointer is elsewhere. */
    at: null as THREE.Vector2 | null,
    down: false,
    dragged: false,
    yaw: 0,
    pitch: 0,
    speed: 0,
  };
  const clamp = (value: number, [min, max]: [number, number]) => Math.min(max, Math.max(min, value));

  const track = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.at = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
    );
  };
  canvas.addEventListener("pointermove", track, listen);
  canvas.addEventListener("pointerleave", () => (pointer.at = null), listen);
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      track(event);
      pointer.down = true;
      pointer.dragged = false;
      canvas.dataset.dragging = "";
    },
    listen,
  );
  addEventListener(
    "pointermove",
    (event) => {
      if (!pointer.down) return;
      if (Math.abs(event.movementX) + Math.abs(event.movementY) > 2) pointer.dragged = true;
      pointer.speed = event.movementX * 0.006;
      pointer.yaw = clamp(pointer.yaw + pointer.speed, yaw);
      pointer.pitch = clamp(pointer.pitch + event.movementY * 0.004, pitch);
    },
    listen,
  );
  const release = () => {
    pointer.down = false;
    delete canvas.dataset.dragging;
  };
  addEventListener("pointerup", release, listen);
  addEventListener("pointercancel", release, listen);

  /* --- loop --- */
  let frame = 0;
  let previous = 0;
  let time = 0;
  let visible = true;
  const slow = { frames: 0, total: 0 };

  /** Steps the resolution down when the device can't keep up (measured over 45 frames). */
  function watchSpeed(raw: number) {
    if (raw > 0.25 || pixelRatio() <= 1) return;
    slow.frames++;
    slow.total += raw;
    if (slow.frames < 45) return;
    if (slow.total / slow.frames > 1 / 40) {
      quality *= 0.75;
      measure();
    }
    slow.frames = slow.total = 0;
  }

  function loop(now: number) {
    frame = requestAnimationFrame(loop);
    const raw = (now - previous) / 1000;
    previous = now;
    if (!visible || !size.width) return;
    watchSpeed(raw);
    const dt = Math.min(0.05, raw);
    if (!still) time += dt;
    if (!pointer.down) {
      if (springBack) {
        const decay = Math.exp(-dt * 1.8);
        pointer.yaw *= decay;
        pointer.pitch *= decay;
      } else if (!still) {
        pointer.speed *= Math.exp(-dt * 3);
        pointer.yaw = clamp(pointer.yaw + pointer.speed, yaw);
      }
    }
    onFrame({ time, dt });
    renderer.render(scene, camera);
  }

  const resize = new ResizeObserver(measure);
  const onScreen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));

  return {
    scene,
    camera,
    size,
    pointer,
    still,
    signal: abort.signal,
    /** Call once everything is in the scene. */
    start() {
      resize.observe(canvas);
      onScreen.observe(canvas);
      measure();
      frame = requestAnimationFrame(loop);
    },
    /** Position of a world point on the canvas, in CSS pixels. */
    toScreen(point: THREE.Vector3) {
      const p = point.clone().project(camera);
      return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height };
    },
    dispose() {
      cancelAnimationFrame(frame);
      abort.abort();
      resize.disconnect();
      onScreen.disconnect();
      disposeAll(scene);
      renderer.dispose();
      // Browsers allow only a few live contexts; don't wait for garbage collection.
      renderer.forceContextLoss();
    },
  };
}

function disposeAll(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    if (object instanceof THREE.InstancedMesh) object.dispose();
    for (const material of [object.material].flat()) {
      (material as THREE.MeshBasicMaterial).map?.dispose();
      material.dispose();
    }
  });
}

/** The same warm light as on the public page. */
export function addLights(scene: THREE.Scene) {
  const key = new THREE.DirectionalLight(0xffeedd, 2.4);
  key.position.set(-5, 9, 7);
  const rim = new THREE.DirectionalLight(0xffc9a8, 1.8);
  rim.position.set(7, 4, -6);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2a2622, 1.5), key, rim);
}

/**
 * Scales and moves `group` so that `points` (in its local space) fill the box
 * given in pixels. Perspective is not linear, so it closes in over a few steps.
 */
export function fitInside(
  { camera, size }: Pick<Stage, "camera" | "size">,
  group: THREE.Object3D,
  points: THREE.Vector3[],
  area: { left: number; right: number; top: number; bottom: number },
) {
  const p = new THREE.Vector3();
  const pixelsPerUnit = size.height / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z);
  group.position.set(0, 0, 0);
  group.scale.setScalar(1);
  for (let step = 0; step < 6; step++) {
    const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    group.updateMatrixWorld(true);
    for (const point of points) {
      p.copy(point).applyMatrix4(group.matrixWorld).project(camera);
      const x = ((p.x + 1) / 2) * size.width;
      const y = ((1 - p.y) / 2) * size.height;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y);
    }
    const zoom = Math.min(
      (area.right - area.left) / (box.right - box.left),
      (area.bottom - area.top) / (box.bottom - box.top),
    );
    p.copy(group.position).project(camera);
    const originX = ((p.x + 1) / 2) * size.width;
    const originY = ((1 - p.y) / 2) * size.height;
    const centerX = originX + ((box.left + box.right) / 2 - originX) * zoom;
    const centerY = originY + ((box.top + box.bottom) / 2 - originY) * zoom;
    group.scale.multiplyScalar(zoom);
    group.position.x += ((area.left + area.right) / 2 - centerX) / pixelsPerUnit;
    group.position.y -= ((area.top + area.bottom) / 2 - centerY) / pixelsPerUnit;
  }
}
