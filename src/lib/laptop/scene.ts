import * as THREE from "three";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { animate, createTimeline, stagger, type JSAnimation } from "animejs";
import { COLORS, HEADER_HEIGHT, SENT_EVENT, SMALL_SCREEN, type LaptopParts, type Stop, type StopKind } from "./config";
import { NEUTRAL, buildLaptop, type Key } from "./model";
import { createScreen } from "./screen";

/* ---------------------------------------------------------------- poses --- */

/**
 * Everything the scroll timeline animates. Offsets are in model units, angles in
 * radians. Position and size are not part of a pose: `frameStops` fits every pose
 * into the free space of the current window.
 */
const REST = {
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
type Pose = typeof REST;

const POSES: Record<Exclude<StopKind, "project">, Pose> = {
  home: {
    ...REST, yaw: -0.6, pitch: 0.46, roll: 0.05, lid: 1.95,
    base: -1.8, battery: -1.25, board: -0.6, keys: 0.42, lift: 0.45, shell: 0.7,
    glowBattery: 1, glowBoard: 1, glowKeys: 1, tags: 1,
  },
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
const PROJECT_ANGLES = [[-0.42, 0.16], [0.36, 0.1], [-0.3, 0.24], [0.42, 0.12], [-0.36, 0.2], [0.3, 0.1]];

function poses(stops: Stop[]): Pose[] {
  let project = 0;
  return stops.map((stop) => {
    if (stop.kind !== "project") return POSES[stop.kind];
    const [yaw, pitch] = PROJECT_ANGLES[project++ % PROJECT_ANGLES.length];
    return { ...REST, yaw, pitch };
  });
}

/**
 * On the way to these stops some parts have to wait for others, or they would pass
 * through each other: [start, end] within the 1000 ms between two stops.
 */
const ORDER: Partial<Record<StopKind, Partial<Record<keyof Pose, [number, number]>>>> = {
  // The screen's light goes out before the keys fly past it, and comes on once the lid is open.
  skills: { glowPanel: [0, 340] },
  process: { topY: [360, 760], topZ: [400, 860], lid: [400, 860], board: [560, 1000], base: [560, 1000] },
  education: { board: [220, 620] },
  contact: { topY: [360, 1000], topZ: [360, 900], lid: [480, 1000], glowPanel: [720, 1000] },
};

/** Where the laptop sits and how big it is, in world units. */
type Placement = { x: number; y: number; scale: number };

/** How far the pointer and the idle movement can turn the laptop; framing leaves room for it. */
const SWAY = { yaw: 0.155, pitch: 0.05 };
const FIELD_OF_VIEW = 24;
const CAMERA_DISTANCE = 16.7;

/* ---------------------------------------------------------------- scene --- */

export type LaptopOptions = {
  /** Holds the canvas, the ruler (`[data-rule] a`), leader lines and their labels. */
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  /** One <section> per stop, in the same order. */
  sections: HTMLElement[];
  stops: Stop[];
  parts: LaptopParts;
  font: string;
};

/** Mounts the scroll-driven laptop. Throws when WebGL is unavailable. Returns a cleanup function. */
export function createLaptop({ stage, canvas, sections, stops, parts, font }: LaptopOptions): () => void {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cleanup = new AbortController();
  const listen = { signal: cleanup.signal, passive: true };
  const count = stops.length;
  const colors = stops.map((stop) => new THREE.Color(stop.color));
  const indexOf = (kind: StopKind) => stops.findIndex((stop) => stop.kind === kind);
  const firstProject = indexOf("project");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 4, 60);
  camera.position.z = CAMERA_DISTANCE;
  const keyLight = new THREE.DirectionalLight(0xffeedd, 2.4);
  keyLight.position.set(-5, 9, 7);
  const rimLight = new THREE.DirectionalLight(0xffc9a8, 1.8);
  rimLight.position.set(7, 4, -6);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2a2622, 1.5), keyLight, rimLight);

  const screen = createScreen(stops, font);
  const screenTexture = new THREE.CanvasTexture(screen.canvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.anisotropy = 8;
  screenTexture.generateMipmaps = false;
  screenTexture.minFilter = THREE.LinearFilter;

  const model = buildLaptop(parts, screenTexture, font);
  const turn = new THREE.Group();
  const tilt = new THREE.Group();
  turn.add(model.root);
  tilt.add(turn);
  scene.add(tilt);

  const glow = createGlow();
  scene.add(glow);

  /* --- scroll timeline: one second per stop --- */
  const path = poses(stops);
  const pose: Pose = { ...path[0] };
  const timeline = createTimeline({ autoplay: false, defaults: { duration: 1000, ease: "inOut(2)" } });
  path.slice(1).forEach((next, i) => {
    const order = ORDER[stops[i + 1].kind] ?? {};
    const values = Object.entries(next).map(([name, to]) => {
      const [start, end] = order[name as keyof Pose] ?? [0, 1000];
      return [name, { to, delay: start, duration: end - start }];
    });
    timeline.add(pose, Object.fromEntries(values), i * 1000);
  });

  // Keys, modules and cells leave the body one after another around their own stop. They
  // are back in place before the lid closes over them, and wait until it is out of the way.
  const scatter = (targets: { o: number }[], stop: number, start: number) => {
    if (stop < 1 || targets.length === 0) return;
    const spread = (total: number) => stagger(targets.length > 1 ? total / (targets.length - 1) : 0);
    const rise = (1000 - start) * 0.6;
    timeline.add(
      targets,
      { o: 1, duration: rise, ease: "out(3)", delay: spread(1000 - start - rise) },
      (stop - 1) * 1000 + start,
    );
    if (stop < count - 1) timeline.add(targets, { o: 0, duration: 280, delay: spread(100) }, stop * 1000);
  };
  scatter(model.keys, indexOf("skills"), 220);
  scatter(model.modules, indexOf("process"), 620);
  scatter(model.cells, indexOf("education"), 340);

  /* --- one-off animations --- */
  const running = new Set<JSAnimation>();
  const play = (animation: JSAnimation) => {
    running.add(animation);
    animation.then(() => running.delete(animation));
  };
  const intro = { v: still ? 1 : 0 };
  if (!still) play(animate(intro, { v: 1, duration: 1900, delay: 250, ease: "inOut(3)" }));

  const pulse = { v: 0 };
  addEventListener(
    SENT_EVENT,
    () => play(animate(pulse, { v: [0, 1], duration: 2200, ease: "out(2)", onComplete: () => (pulse.v = 0) })),
    listen,
  );

  /* --- layout --- */
  const loose: { o: number }[] = [...model.keys, ...model.modules, ...model.cells];
  const corner = new THREE.Vector3();
  let width = 0;
  let height = 0;
  let small = false;
  let centers: number[] = [];
  /** Lowered on slow devices, see watchSpeed. */
  let quality = 1;
  let placements: Placement[] = stops.map(() => ({ x: 0, y: 0, scale: 1 }));
  const pixelRatio = () => Math.max(1, Math.min(devicePixelRatio, 2) * quality);

  function measure() {
    const rect = stage.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    if (!width || !height) return;
    small = innerWidth <= SMALL_SCREEN;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(width, height, false);

    // Tall sections (the contact form) count from their first screenful.
    const view = small ? innerHeight - HEADER_HEIGHT - height : innerHeight;
    centers = sections.map((section, i) => {
      const half = section.offsetHeight / 2;
      return section.getBoundingClientRect().top + scrollY + (i === count - 1 ? Math.min(half, view / 2) : half);
    });

    camera.aspect = width / height;
    // On wide screens the optical axis goes through the area beside the text.
    if (small) camera.clearViewOffset();
    else camera.setViewOffset(width, height, -width * 0.165, 0, width, height);
    camera.updateProjectionMatrix();
    placements = frameStops();
  }

  /** The part of the stage the laptop may use at a stop, in pixels. */
  function freeArea(index: number) {
    if (small) return { left: 14, right: width - 14, top: 14, bottom: height - 14 };
    const text = sections[index].firstElementChild!.getBoundingClientRect();
    // Leader labels on the first screen need room on both sides.
    const labels = stops[index].kind === "home" && innerWidth > 1080;
    const area = {
      left: text.right - stage.getBoundingClientRect().left + (labels ? 124 : 36),
      right: width - (labels ? 178 : 76),
      top: HEADER_HEIGHT + 14,
      bottom: height - 28,
    };
    // Don't let the laptop fill the window edge to edge on large monitors.
    const spare = Math.max(0, (area.bottom - area.top) * 0.08);
    return { ...area, top: area.top + spare / 2, bottom: area.bottom - spare / 2 };
  }

  /**
   * Finds, for every stop, the largest placement that keeps the whole laptop
   * inside the free area, whichever way the pointer turns it.
   */
  function frameStops(): Placement[] {
    const saved = { pose: { ...pose }, parts: loose.map((item) => item.o) };
    const pixelsPerUnit = height / (2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360) * CAMERA_DISTANCE);
    camera.updateMatrixWorld();

    const result = stops.map((stop, i): Placement => {
      Object.assign(pose, path[i]);
      model.keys.forEach((key) => (key.o = Number(stop.kind === "skills")));
      model.modules.forEach((chip) => (chip.o = Number(stop.kind === "process")));
      model.cells.forEach((cell) => (cell.o = Number(stop.kind === "education")));
      arrangeParts(1, 0);
      const points = outline(model.root);
      const area = freeArea(i);
      const place = { x: 0, y: 0, scale: 1 };

      // Perspective makes this slightly non-linear, so close in on it in a few steps.
      for (let step = 0; step < 5; step++) {
        const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
        for (const yaw of [-SWAY.yaw, 0, SWAY.yaw])
          for (const pitch of [-SWAY.pitch, SWAY.pitch]) {
            turn.rotation.y = pose.yaw + yaw;
            tilt.rotation.set(pose.pitch + pitch, 0, pose.roll);
            tilt.position.set(place.x, place.y, 0);
            tilt.scale.setScalar(place.scale);
            tilt.updateMatrixWorld(true);
            for (const point of points) {
              corner.copy(point).applyMatrix4(turn.matrixWorld).project(camera);
              const x = ((corner.x + 1) / 2) * width;
              const y = ((1 - corner.y) / 2) * height;
              box.left = Math.min(box.left, x);
              box.right = Math.max(box.right, x);
              box.top = Math.min(box.top, y);
              box.bottom = Math.max(box.bottom, y);
            }
          }
        const zoom = Math.min(
          (area.right - area.left) / (box.right - box.left),
          (area.bottom - area.top) / (box.bottom - box.top),
        );
        // Scaling happens around the model's origin, so its distance to the box centre scales too.
        const origin = corner.set(place.x, place.y, 0).project(camera);
        const originX = ((origin.x + 1) / 2) * width;
        const originY = ((1 - origin.y) / 2) * height;
        const centerX = originX + ((box.left + box.right) / 2 - originX) * zoom;
        const centerY = originY + ((box.top + box.bottom) / 2 - originY) * zoom;
        place.scale *= zoom;
        place.x += ((area.left + area.right) / 2 - centerX) / pixelsPerUnit;
        place.y -= ((area.top + area.bottom) / 2 - centerY) / pixelsPerUnit;
      }
      return place;
    });

    Object.assign(pose, saved.pose);
    loose.forEach((item, i) => (item.o = saved.parts[i]));
    return result;
  }

  /** Scroll position as a fractional stop index; the laptop rests around each section's centre. */
  function scrollPosition() {
    if (count < 2) return 0;
    const y = scrollY + (small ? (HEADER_HEIGHT + height + innerHeight) / 2 : innerHeight / 2);
    let i = 0;
    while (i < count - 2 && y > centers[i + 1]) i++;
    const between = (y - centers[i]) / (centers[i + 1] - centers[i]);
    return i + Math.min(1, Math.max(0, (between - 0.2) / 0.6));
  }

  /* --- pointer: look around, drag to spin, press the skill keys --- */
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, spin: 0, lean: 0, down: false };
  addEventListener(
    "pointermove",
    (event) => {
      pointer.targetX = (event.clientX / innerWidth) * 2 - 1;
      pointer.targetY = (event.clientY / innerHeight) * 2 - 1;
      if (!pointer.down) return;
      pointer.spin += event.movementX * 0.007;
      pointer.lean = Math.min(0.6, Math.max(-0.6, pointer.lean + event.movementY * 0.004));
    },
    listen,
  );
  const ray = new THREE.Raycaster();
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      pointer.down = true;
      canvas.dataset.dragging = "";
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((event.clientY - rect.top) / rect.height) * 2,
        ),
        camera,
      );
      let hit: { key: Key; distance: number } | null = null;
      for (const key of model.keys) {
        const [first] = ray.intersectObject(key.group.children[1]);
        if (first && (!hit || first.distance < hit.distance)) hit = { key, distance: first.distance };
      }
      if (hit) play(animate(hit.key, { press: [1, 0], duration: 500, ease: "out(3)" }));
    },
    listen,
  );
  const release = () => {
    pointer.down = false;
    delete canvas.dataset.dragging;
  };
  addEventListener("pointerup", release, listen);
  addEventListener("pointercancel", release, listen);

  /* --- frame --- */
  const ruler = [...stage.querySelectorAll<HTMLElement>("[data-rule] a")];
  const drawLeaders = createLeaders(stage, model.anchors, camera);
  const accent = new THREE.Color();
  const skillsColor = new THREE.Color(COLORS.skills);
  const boardColor = new THREE.Color(COLORS.process);
  const batteryColor = new THREE.Color(COLORS.education);
  const tint = (material: { color: THREE.Color }, color: THREE.Color, weight: number) =>
    material.color.copy(NEUTRAL).multiplyScalar(0.75).lerp(color, weight);

  const resize = new ResizeObserver(measure);
  resize.observe(document.body);
  resize.observe(stage);
  addEventListener("resize", measure, listen);
  measure();
  let position = scrollPosition();
  let time = 0;
  let previous = 0;
  let current = -1;
  let screenAge = Infinity;
  let frame = 0;
  let visible = true;
  const slow = { frames: 0, total: 0 };

  /** Turns the whole laptop and moves it to the place found by frameStops. */
  function aim(dt: number) {
    pointer.x += (pointer.targetX - pointer.x) * 0.06;
    pointer.y += (pointer.targetY - pointer.y) * 0.06;
    if (!pointer.down) {
      pointer.spin *= Math.exp(-dt * 1.6);
      pointer.lean *= Math.exp(-dt * 1.6);
    }
    const look = still ? 0 : 1;
    turn.rotation.y = pose.yaw + look * (pointer.x * 0.12 + Math.sin(time * 0.45) * 0.035) + pointer.spin;
    tilt.rotation.x = pose.pitch + look * pointer.y * SWAY.pitch + pointer.lean;
    tilt.rotation.z = pose.roll;

    const i = Math.min(count - 1, Math.floor(position));
    const from = placements[i];
    const to = placements[Math.min(count - 1, i + 1)];
    const t = position - i;
    const eased = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
    const mix = (a: number, b: number) => a + (b - a) * eased;
    tilt.position.set(mix(from.x, to.x), mix(from.y, to.y) + Math.sin(time * 0.9) * 0.05, 0);
    tilt.scale.setScalar(mix(from.scale, to.scale));
  }

  /** Puts every part where the current pose wants it. `spread` 0 = assembled, 1 = as posed. */
  function arrangeParts(spread: number, time: number) {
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

  function applyColors() {
    const i = Math.min(count - 1, Math.floor(position));
    accent.copy(colors[i]).lerp(colors[Math.min(count - 1, i + 1)], position - i);
    const { lines } = model;
    tint(lines.skillKeys, skillsColor, 0.35 + 0.65 * pose.glowKeys);
    tint(lines.keys, skillsColor, pose.glowKeys * 0.45);
    tint(lines.board, boardColor, pose.glowBoard);
    tint(lines.battery, batteryColor, pose.glowBattery);
    // On the first screen the display already wears the colour of the section it leads to.
    tint(lines.panel, firstProject > 0 && position < 1 ? colors[firstProject] : accent, pose.glowPanel);
    model.lamp.color.copy(accent);
    model.lamp.intensity = 10 * pose.glowPanel;
    glow.material.color.copy(accent);
    glow.material.opacity = 0.17 + 0.05 * Math.sin(time);
  }

  function dimText() {
    if (small || count < 2) return;
    const middle = innerHeight / 2;
    const rects = sections.map((section) => section.firstElementChild!.getBoundingClientRect());
    sections.forEach((section, i) => {
      const distance = Math.max(0, rects[i].top - middle, middle - rects[i].bottom) / innerHeight;
      section.style.setProperty("--dim", Math.max(0.15, 1 - distance * 3.6).toFixed(2));
    });
  }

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
    if (!visible || !width) return;
    const dt = Math.min(0.05, raw);
    if (!still) time += dt;
    watchSpeed(raw);

    const target = scrollPosition();
    position += (target - position) * (still ? 1 : 1 - Math.exp(-dt * 7));
    if (Math.abs(target - position) < 0.0005) position = target;
    // Stay just short of the end: a completed timeline would stop responding to seeks.
    if (count > 1) timeline.seek(Math.min(position * 1000, (count - 1) * 1000 - 0.01));

    const nearest = Math.round(position);
    if (nearest !== current) {
      current = nearest;
      ruler.forEach((link, i) => link.toggleAttribute("data-current", i === nearest));
    }

    aim(dt);
    arrangeParts(intro.v, time);
    applyColors();
    screenAge += dt;
    if (screenAge > 1 / 40) {
      if (screen.draw(position, time, pulse.v)) screenTexture.needsUpdate = true;
      screenAge = 0;
    }
    tilt.updateMatrixWorld(true);
    drawLeaders(small ? 0 : pose.tags ** 3 * Math.max(0, intro.v * 2 - 1), width, height);
    renderer.render(scene, camera);
    dimText();
  }

  const onScreen = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
  onScreen.observe(stage);
  frame = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(frame);
    cleanup.abort();
    resize.disconnect();
    onScreen.disconnect();
    timeline.pause();
    running.forEach((animation) => animation.pause());
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat()) {
        (material as THREE.MeshBasicMaterial).map?.dispose();
        material.dispose();
      }
    });
    renderer.dispose();
  };
}

/** Corners of every part's bounding box, relative to `root`. */
function outline(root: THREE.Object3D): THREE.Vector3[] {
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
function createGlow() {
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

type Anchors = Record<string, { object: THREE.Object3D; at: THREE.Vector3 }>;

/**
 * Leader lines of the exploded view: each part points at the section it stands
 * for. Labels are links (`[data-tag]`), wires are `<g data-wire>` in one svg.
 */
function createLeaders(stage: HTMLElement, anchors: Anchors, camera: THREE.Camera) {
  const layer = stage.querySelector<HTMLElement>("[data-leaders]");
  const items = [...stage.querySelectorAll<HTMLElement>("[data-tag]")].flatMap((tag) => {
    const name = tag.dataset.tag!;
    const wire = stage.querySelector(`[data-wire="${name}"]`);
    return anchors[name] && wire
      ? [{ name, tag, polyline: wire.querySelector("polyline")!, dot: wire.querySelector("circle")!, ...anchors[name] }]
      : [];
  });
  const point = new THREE.Vector3();

  return (opacity: number, width: number, height: number) => {
    if (!layer) return;
    const shown = opacity > 0.02;
    layer.style.opacity = String(shown ? opacity : 0);
    layer.style.visibility = shown ? "visible" : "hidden";
    if (!shown) return;

    const points = items.map((item) => {
      item.object.localToWorld(point.copy(item.at)).project(camera);
      return { ...item, x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
    });
    const place = (item: (typeof points)[number], path: string, x: number, y: number) => {
      item.polyline.setAttribute("points", path);
      item.dot.setAttribute("cx", String(item.x));
      item.dot.setAttribute("cy", String(item.y));
      item.tag.style.transform = `translate(${x}px, ${y}px)`;
    };

    // The display's label sits to its left, the others share a column on the right.
    const right = points.filter((item) => item.name !== "projects").sort((a, b) => a.y - b.y);
    for (const item of points) {
      if (item.name !== "projects") continue;
      const end = item.x - 34;
      place(item, `${item.x},${item.y} ${item.x - 18},${item.y - 18} ${end},${item.y - 18}`, end - item.tag.offsetWidth + 4, item.y - 40);
    }
    const column = Math.min(width - 168, Math.max(...right.map((item) => item.x)) + 42);
    let last = -Infinity;
    for (const item of right) {
      const y = Math.max(last + 44, item.y - 26);
      last = y;
      const bend = item.x + Math.min(Math.abs(y - item.y), Math.max(0, column - item.x));
      place(item, `${item.x},${item.y} ${bend},${y} ${column + 18},${y}`, column + 16, y - 22);
    }
  };
}
