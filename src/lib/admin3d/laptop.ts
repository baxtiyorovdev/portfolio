import * as THREE from "three";
import { animate, type JSAnimation } from "animejs";
import { COLORS, type LaptopParts, type Stop } from "@/lib/laptop/config";
import { NEUTRAL, buildLaptop, type Laptop } from "@/lib/laptop/model";
import { POSES, PROJECT_ANGLES, REST, arrangeParts, createGlow, disposeTree, outline, type Pose } from "@/lib/laptop/pose";
import { createScreen } from "@/lib/laptop/screen";
import { addLights, createStage, fitInside } from "./stage";

/** What the admin panel wants to look at. "locked" and "awake" belong to the login page. */
export type LaptopView = "locked" | "awake" | "project" | "skills" | "process" | "education";

const VIEW_POSES: Record<Exclude<LaptopView, "project">, Pose> = {
  locked: { ...REST, yaw: -0.52, pitch: 0.42, lid: 1.02, glowKeys: 1 },
  awake: { ...REST, yaw: -0.44, pitch: 0.42, lid: 1.86, glowKeys: 1 },
  skills: POSES.skills,
  process: POSES.process,
  education: POSES.education,
};

type LaptopPreviewOptions = {
  canvas: HTMLCanvasElement;
  font: string;
  stops: Stop[];
  parts: LaptopParts;
  view: LaptopView;
  /** Which stop the screen shows. */
  index: number;
};

/**
 * The laptop of the public page, without the scrolling: it moves between a few
 * poses and is rebuilt when the content printed on it changes.
 */
export function createLaptopPreview({ canvas, font, stops, parts, view, index }: LaptopPreviewOptions) {
  const stage = createStage({
    canvas,
    fieldOfView: 24,
    distance: 16.7,
    springBack: true,
    onResize: reframe,
    onFrame,
  });
  const { scene, camera, pointer, size, still } = stage;
  addLights(scene);
  const glow = createGlow();
  scene.add(glow);

  // Fitting moves `holder`; the pose, the pointer and the idle movement turn what is inside.
  const holder = new THREE.Group();
  const tilt = new THREE.Group();
  const turn = new THREE.Group();
  holder.add(tilt);
  tilt.add(turn);
  scene.add(holder);

  let screen: ReturnType<typeof createScreen>;
  let texture: THREE.CanvasTexture;
  let model: Laptop;

  function makeScreen(next: Stop[]) {
    stops = next;
    screen = createScreen(next, font);
    texture = new THREE.CanvasTexture(screen.canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
  }
  function makeModel(next: LaptopParts) {
    parts = next;
    if (model) {
      turn.remove(model.root);
      disposeTree(model.root);
    }
    model = buildLaptop(next, texture, font);
    turn.add(model.root);
    looseParts(view).forEach((item) => (item.o = 1));
  }

  const poseOf = (name: LaptopView, at: number): Pose => {
    if (name !== "project") return VIEW_POSES[name];
    const [yaw, pitch] = PROJECT_ANGLES[at % PROJECT_ANGLES.length];
    return { ...REST, yaw, pitch };
  };
  /** The parts that leave the body in this view. */
  const looseParts = (name: LaptopView): { o: number }[] =>
    name === "skills" ? model.keys : name === "process" ? model.modules : name === "education" ? model.cells : [];

  makeScreen(stops);
  makeModel(parts);
  const pose: Pose = { ...poseOf(view, index) };
  const place = { x: 0, y: 0, scale: 1 };
  let position = index;
  let target = index;
  const pulse = { v: 0 };
  const shake = { v: 0 };

  /* --- animations --- */
  const running = new Set<JSAnimation>();
  const play = (animation: JSAnimation) => {
    running.add(animation);
    animation.then(() => running.delete(animation));
  };

  /** Largest placement that keeps the whole laptop inside the canvas in a given view. */
  function frameOf(name: LaptopView, at: number) {
    const saved = { pose: { ...pose }, x: place.x, y: place.y, scale: place.scale };
    const all: { o: number }[] = [...model.keys, ...model.modules, ...model.cells];
    const amounts = all.map((item) => item.o);
    Object.assign(pose, poseOf(name, at));
    all.forEach((item) => (item.o = 0));
    looseParts(name).forEach((item) => (item.o = 1));

    arrangeParts(model, pose, 1, 0);
    // Room for the pointer and the idle movement to turn it.
    const points = [-0.14, 0.14].flatMap((sway) => {
      turn.rotation.y = pose.yaw + sway;
      tilt.rotation.set(pose.pitch, 0, pose.roll);
      tilt.updateMatrix();
      turn.updateMatrix();
      const matrix = tilt.matrix.clone().multiply(turn.matrix);
      return outline(model.root).map((point) => point.applyMatrix4(matrix));
    });
    fitInside({ camera, size }, holder, points, { left: 14, right: size.width - 14, top: 14, bottom: size.height - 18 });
    const result = { x: holder.position.x, y: holder.position.y, scale: holder.scale.x };

    Object.assign(pose, saved.pose);
    all.forEach((item, i) => (item.o = amounts[i]));
    return result;
  }
  function reframe() {
    // A resize may arrive in the middle of a move; the end of the move is what counts.
    Object.assign(place, frameOf(view, target));
  }

  function setView(next: LaptopView, at = 0) {
    if (next === view && at === target) return;
    const from = looseParts(view);
    const changed = next !== view;
    view = next;
    target = at;
    const to = poseOf(next, at);
    const frame = size.width ? frameOf(next, at) : { ...place };
    if (still) {
      from.forEach((item) => (item.o = 0));
      looseParts(next).forEach((item) => (item.o = 1));
      Object.assign(pose, to);
      Object.assign(place, frame);
      return;
    }
    running.forEach((animation) => animation.pause());
    running.clear();

    // Parts must not pass through each other: the lid closes before the upper half lifts off,
    // and the upper half lands before the lid opens again.
    const lifting = to.topY > pose.topY;
    const landing = to.topY < pose.topY;
    const timing: Partial<Record<keyof Pose, [delay: number, duration: number]>> = lifting
      ? { lid: [260, 420], topY: [640, 520], topZ: [700, 560], base: [700, 560], battery: [700, 560], board: [700, 560] }
      : landing
        ? { topY: [300, 560], topZ: [260, 520], base: [260, 500], battery: [260, 500], board: [260, 500], lid: [820, 620] }
        : {};
    for (const key of Object.keys(to) as (keyof Pose)[]) {
      const [delay, duration] = timing[key] ?? [changed ? 200 : 0, 1000];
      play(animate(pose, { [key]: to[key], delay, duration, ease: "inOut(2.4)" }));
    }
    play(animate(place, { ...frame, delay: changed ? 200 : 0, duration: 1100, ease: "inOut(2.4)" }));
    if (!changed) return;
    if (from.length) play(animate(from, { o: 0, duration: 300, ease: "out(2)" }));
    const loose = looseParts(next);
    if (loose.length) play(animate(loose, { o: 1, duration: 620, delay: (_: unknown, i = 0) => 960 + i * 45, ease: "out(3)" }));
  }

  /* --- colours --- */
  const accent = new THREE.Color();
  const mixed = new THREE.Color();
  const tints = {
    skills: new THREE.Color(COLORS.skills),
    process: new THREE.Color(COLORS.process),
    education: new THREE.Color(COLORS.education),
  };
  const tint = (material: { color: THREE.Color }, color: THREE.Color, weight: number) =>
    material.color.copy(NEUTRAL).multiplyScalar(0.75).lerp(color, weight);

  function applyColors(time: number) {
    const i = Math.min(stops.length - 1, Math.floor(position));
    const j = Math.min(stops.length - 1, i + 1);
    accent.set(stops[i].color).lerp(mixed.set(stops[j].color), position - i);
    const { lines, lamp } = model;
    tint(lines.skillKeys, tints.skills, 0.35 + 0.65 * pose.glowKeys);
    tint(lines.keys, tints.skills, pose.glowKeys * 0.45);
    tint(lines.board, tints.process, pose.glowBoard);
    tint(lines.battery, tints.education, pose.glowBattery);
    tint(lines.panel, accent, pose.glowPanel);
    lamp.color.copy(accent);
    // The light reaches the keys only through the open lid.
    lamp.intensity = 10 * pose.glowPanel * Math.min(1, Math.max(0, (pose.lid - 0.5) / 1.3));
    glow.material.color
      .copy(accent)
      .lerp(tints.skills, pose.glowKeys * (1 - pose.glowPanel))
      .lerp(tints.process, pose.glowBoard)
      .lerp(tints.education, pose.glowBattery);
    glow.material.opacity = 0.17 + 0.05 * Math.sin(time);
  }

  /* --- frame --- */
  const look = { x: 0, y: 0 };
  let screenAge = Infinity;

  function onFrame({ time, dt }: { time: number; dt: number }) {
    const ease = still ? 1 : 1 - Math.exp(-dt * 5);
    look.x += ((pointer.at?.x ?? 0) - look.x) * ease;
    look.y += ((pointer.at?.y ?? 0) - look.y) * ease;
    position += (target - position) * (still ? 1 : 1 - Math.exp(-dt * 6));
    if (Math.abs(target - position) < 0.002) position = target;

    const sway = still ? 0 : look.x * 0.1 + Math.sin(time * 0.45) * 0.035;
    turn.rotation.y = pose.yaw + sway + pointer.yaw + Math.sin(shake.v * Math.PI * 6) * (1 - shake.v) * 0.2;
    tilt.rotation.set(pose.pitch - (still ? 0 : look.y * 0.04) + pointer.pitch, 0, pose.roll);
    holder.position.set(place.x, place.y + Math.sin(time * 0.9) * 0.04, 0);
    holder.scale.setScalar(place.scale);

    arrangeParts(model, pose, 1, time);
    applyColors(time);
    screenAge += dt;
    if (screenAge > 1 / 40) {
      if (screen.draw(position, time, pulse.v)) texture.needsUpdate = true;
      screenAge = 0;
    }
  }

  stage.start();

  return {
    setView,
    /** New labels for the parts: the laptop is rebuilt in place. */
    setParts(next: LaptopParts) {
      if (JSON.stringify(next) === JSON.stringify(parts)) return;
      running.forEach((animation) => animation.pause());
      running.clear();
      makeModel(next);
      Object.assign(pose, poseOf(view, target));
      if (size.width) reframe();
    },
    setStops(next: Stop[]) {
      if (JSON.stringify(next) === JSON.stringify(stops)) return;
      target = Math.min(target, next.length - 1);
      position = Math.min(position, next.length - 1);
      const old = texture;
      makeScreen(next);
      makeModel(parts);
      old.dispose();
    },
    /** Pushes a key down, like a finger would. */
    press(i: number) {
      if (still || !model.keys.length) return;
      play(animate(model.keys[i % model.keys.length], { press: [1, 0], duration: 420, ease: "out(3)" }));
    },
    /** A wave across the dot-matrix screen. */
    ripple() {
      if (!still) play(animate(pulse, { v: [0, 1], duration: 1800, ease: "out(2)", onComplete: () => (pulse.v = 0) }));
    },
    /** Shakes its head: no. */
    refuse() {
      if (!still) play(animate(shake, { v: [0, 1], duration: 700, ease: "linear", onComplete: () => (shake.v = 0) }));
    },
    dispose() {
      running.forEach((animation) => animation.pause());
      stage.dispose();
      texture.dispose();
    },
  };
}
export type LaptopPreview = ReturnType<typeof createLaptopPreview>;
