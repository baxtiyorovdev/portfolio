import * as THREE from "three";
import { animate, createTimeline, stagger, type JSAnimation } from "animejs";
import { COLORS, HEADER_HEIGHT, SENT_EVENT, SMALL_SCREEN, type LaptopParts, type Stop, type StopKind } from "./config";
import { NEUTRAL, buildLaptop, type Key } from "./model";
import { POSES, PROJECT_ANGLES, REST, arrangeParts, createGlow, disposeTree, outline, type Pose } from "./pose";
import { createScreen } from "./screen";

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
  /** Where the sections end on the page, and how much page (map, footer) slides over the stage after that. */
  let end = 0;
  let tail = 0;
  /** Lowered on slow devices, see watchSpeed. */
  let quality = 1;
  let placements: Placement[] = stops.map(() => ({ x: 0, y: 0, scale: 1 }));
  /** The last stop once the page is scrolled to its very end. */
  let docked: Placement = placements[count - 1];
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

    end = stage.parentElement!.getBoundingClientRect().bottom + scrollY;
    // On small screens the stage scrolls away with its sections, so nothing covers it.
    tail = small ? 0 : Math.max(0, document.documentElement.scrollHeight - end);

    camera.aspect = width / height;
    // On wide screens the optical axis goes through the area beside the text.
    if (small) camera.clearViewOffset();
    else camera.setViewOffset(width, height, -width * 0.165, 0, width, height);
    camera.updateProjectionMatrix();
    frameStops();
  }

  /** The part of the stage the laptop may use at a stop, in pixels. `covered` is hidden at the bottom. */
  function freeArea(index: number, covered = 0) {
    if (small) return { left: 14, right: width - 14, top: 14, bottom: height - 14 };
    const text = sections[index].firstElementChild!.getBoundingClientRect();
    // Leader labels on the first screen need room on both sides.
    const labels = stops[index].kind === "home" && innerWidth > 1080;
    const area = {
      left: text.right - stage.getBoundingClientRect().left + (labels ? 124 : 36),
      right: width - (labels ? 178 : 76),
      top: HEADER_HEIGHT + 14,
      // Never less than a thumbnail, even in a very low window.
      bottom: Math.max(HEADER_HEIGHT + 90, height - covered - 28),
    };
    // Don't let the laptop fill the window edge to edge on large monitors.
    const spare = Math.max(0, (area.bottom - area.top) * 0.08);
    return { ...area, top: area.top + spare / 2, bottom: area.bottom - spare / 2 };
  }

  /**
   * Finds, for every stop, the largest placement that keeps the whole laptop
   * inside the free area, whichever way the pointer turns it.
   */
  function frameStops() {
    const saved = { pose: { ...pose }, parts: loose.map((item) => item.o) };
    const pixelsPerUnit = height / (2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360) * CAMERA_DISTANCE);
    camera.updateMatrixWorld();

    const fit = (i: number, covered = 0): Placement => {
      const stop = stops[i];
      Object.assign(pose, path[i]);
      model.keys.forEach((key) => (key.o = Number(stop.kind === "skills")));
      model.modules.forEach((chip) => (chip.o = Number(stop.kind === "process")));
      model.cells.forEach((cell) => (cell.o = Number(stop.kind === "education")));
      arrangeParts(model, pose, 1, 0);
      const points = outline(model.root);
      const area = freeArea(i, covered);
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
      // The badge takes the laptop's place here, so it waits outside the window.
      if (stop.kind === "about" && !small) place.x += (width - area.left + 80) / pixelsPerUnit;
      return place;
    };
    placements = stops.map((_, i) => fit(i));
    docked = tail > 0 ? fit(count - 1, tail) : placements[count - 1];

    Object.assign(pose, saved.pose);
    loose.forEach((item, i) => (item.o = saved.parts[i]));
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
  const panelColor = new THREE.Color();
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
    // The map or footer sliding in from below pushes the laptop up instead of cutting it off.
    const dock = tail > 0 ? Math.min(1, Math.max(0, (scrollY + innerHeight - end) / tail)) : 0;
    const mix = (key: keyof Placement) => {
      const value = from[key] + (to[key] - from[key]) * eased;
      return value + (docked[key] - value) * dock;
    };
    tilt.position.set(mix("x"), mix("y") + Math.sin(time * 0.9) * 0.05, 0);
    tilt.scale.setScalar(mix("scale"));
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
    if (firstProject > 0 && position < 1) panelColor.copy(colors[firstProject]).lerp(colors[1], position);
    else panelColor.copy(accent);
    tint(lines.panel, panelColor, pose.glowPanel);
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
    arrangeParts(model, pose, intro.v, time);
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
    disposeTree(scene);
    renderer.dispose();
  };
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
