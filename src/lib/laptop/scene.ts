import * as THREE from "three";
import { animate, createTimeline, stagger, type JSAnimation } from "animejs";
import { COLORS, HEADER_HEIGHT, SENT_EVENT, SMALL_SCREEN, type LaptopParts, type Stop, type StopKind } from "./config";
import { NEUTRAL, buildLaptop, type Key } from "./model";
import { createScreen } from "./screen";

/* ---------------------------------------------------------------- poses --- */

/** Everything the scroll timeline animates. Offsets are in model units, angles in radians. */
const REST = {
  yaw: 0, pitch: 0.2, roll: 0, x: 0, y: 0, scale: 1,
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
    ...REST, yaw: -0.6, pitch: 0.46, roll: 0.05, y: -0.62, scale: 0.76, lid: 1.95,
    base: -1.8, battery: -1.25, board: -0.6, keys: 0.42, lift: 0.45, shell: 0.7,
    glowBattery: 1, glowBoard: 1, glowKeys: 1, tags: 1,
  },
  skills: { ...REST, yaw: -0.2, pitch: 0.98, x: 0.15, y: -0.35, scale: 0.95, lid: 2.05, glowKeys: 1, glowPanel: 0 },
  process: {
    ...REST, yaw: 0.26, pitch: 0.86, x: 0.2, y: -0.3, scale: 1.02, lid: 2.1, topY: 1.15, topZ: -3.5,
    board: 0.55, battery: -0.12, base: -0.5, glowBoard: 1, glowPanel: 0,
  },
  education: {
    ...REST, yaw: -0.3, pitch: 0.62, x: 0.35, y: -1, lid: 2.1, topY: 2.3, topZ: -3.7,
    board: -0.08, battery: 0.1, base: -0.35, glowBattery: 1, glowPanel: 0,
  },
  contact: { ...REST, yaw: -0.46, pitch: 0.24, x: 0.35, y: -1.45, lid: 1.9 },
};
const PROJECT_ANGLES = [[-0.42, 0.16], [0.36, 0.1], [-0.3, 0.24], [0.42, 0.12], [-0.36, 0.2], [0.3, 0.1]];

function poses(stops: Stop[]): Pose[] {
  let project = 0;
  return stops.map((stop) => {
    if (stop.kind !== "project") return POSES[stop.kind];
    const [yaw, pitch] = PROJECT_ANGLES[project++ % PROJECT_ANGLES.length];
    return { ...REST, yaw, pitch, y: -1.45, scale: 1.12 };
  });
}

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
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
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
  path.slice(1).forEach((next, i) => timeline.add(pose, { ...next }, i * 1000));

  // Keys, modules and cells leave the body one after another around their own stop.
  const scatter = (targets: { o: number }[], stop: number) => {
    if (stop < 1 || targets.length === 0) return;
    timeline.add(targets, { o: 1, duration: 550, ease: "out(3)", delay: stagger(45) }, (stop - 1) * 1000 + 80);
    if (stop < count - 1) {
      timeline.add(targets, { o: 0, duration: 550, ease: "inOut(2)", delay: stagger(35) }, stop * 1000 + 40);
    }
  };
  scatter(model.keys, indexOf("skills"));
  scatter(model.modules, indexOf("process"));
  scatter(model.cells, indexOf("education"));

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
  let width = 0;
  let height = 0;
  let small = false;
  let centers: number[] = [];
  let pixelRatio = Math.min(devicePixelRatio, 2);

  function measure() {
    const rect = stage.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    if (!width || !height) return;
    small = innerWidth <= SMALL_SCREEN;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);

    // Tall sections (the contact form) count from their first screenful.
    const view = small ? innerHeight - HEADER_HEIGHT - height : innerHeight;
    centers = sections.map((section, i) => {
      const half = section.offsetHeight / 2;
      return section.getBoundingClientRect().top + scrollY + (i === count - 1 ? Math.min(half, view / 2) : half);
    });

    // Fit the laptop into the free area: right two thirds on desktop, the whole stage on phones.
    const slope = Math.tan((camera.fov * Math.PI) / 360);
    const aspect = (small ? width : width * 0.66) / height;
    camera.position.z = Math.max((small ? 5.9 : 7.1) / 2 / slope, (small ? 7.4 : 8.7) / 2 / (slope * aspect));
    camera.aspect = width / height;
    if (small) camera.clearViewOffset();
    else camera.setViewOffset(width, height, -width * 0.165, 0, width, height);
    camera.updateProjectionMatrix();
  }
  const resize = new ResizeObserver(measure);
  resize.observe(document.body);
  resize.observe(stage);
  addEventListener("resize", measure, listen);
  measure();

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

  let position = scrollPosition();
  let time = 0;
  let previous = 0;
  let current = -1;
  let screenAge = Infinity;
  let frame = 0;
  let visible = true;
  const slow = { frames: 0, total: 0 };

  function applyPose(dt: number) {
    const spread = intro.v;
    const float = (phase: number) => Math.sin(time * 1.1 + phase) * 0.045 * pose.tags;

    pointer.x += (pointer.targetX - pointer.x) * 0.06;
    pointer.y += (pointer.targetY - pointer.y) * 0.06;
    if (!pointer.down) {
      pointer.spin *= Math.exp(-dt * 1.6);
      pointer.lean *= Math.exp(-dt * 1.6);
    }
    const look = still ? 0 : 1;
    turn.rotation.y = pose.yaw + look * (pointer.x * 0.12 + Math.sin(time * 0.45) * 0.035) + pointer.spin;
    tilt.rotation.x = pose.pitch + look * pointer.y * 0.05 + pointer.lean;
    tilt.rotation.z = pose.roll;
    tilt.position.set(small ? 0 : pose.x, pose.y * (small ? 0.86 : 1) + Math.sin(time * 0.9) * 0.05, 0);
    tilt.scale.setScalar(pose.scale * (small ? 0.84 : 1));

    model.base.position.y = pose.base * spread;
    model.battery.position.y = 0.12 + pose.battery * spread + float(1);
    model.board.position.y = 0.13 + pose.board * spread + float(2);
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
    model.lamp.intensity = 2 + 8 * pose.glowPanel;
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
    if (raw > 0.25 || pixelRatio <= 1) return;
    slow.frames++;
    slow.total += raw;
    if (slow.frames < 45) return;
    if (slow.total / slow.frames > 1 / 40) {
      pixelRatio = Math.max(1, pixelRatio * 0.75);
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

    applyPose(dt);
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
