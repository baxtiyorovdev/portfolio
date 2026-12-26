import { SCREEN_SIZE } from "./model";
import type { Stop, StopKind } from "./config";

const [SW, SH] = SCREEN_SIZE;
const COLS = 56;
const ROWS = 33;
const BAR = 64;

const GLYPHS: Partial<Record<StopKind, string>> = {
  home: "</>",
  about: ":)",
  skills: "{ ; }",
  process: ">_",
  education: "[ + ]",
  contact: "@",
};

function canvas(w: number, h: number) {
  const element = document.createElement("canvas");
  element.width = w;
  element.height = h;
  return { element, ctx: element.getContext("2d", { willReadFrequently: w < 100 })! };
}

/** next/image optimizer URL: smaller, and same-origin so WebGL may read uploaded images. */
const optimized = (src: string) => `/_next/image?url=${encodeURIComponent(src)}&w=1200&q=75`;

/**
 * Paints the laptop's display: project screenshots, or a dot-matrix glyph with
 * ripples. Between two stops the next picture slides in as vertical strips.
 */
export function createScreen(stops: Stop[], font: string) {
  const out = canvas(SW, SH);
  const buffer = canvas(SW, SH);
  let dirty = true;
  let last = -1;

  const glyphs = stops.map((stop) => {
    const text = GLYPHS[stop.kind];
    if (!text) return null;
    const { ctx } = canvas(COLS, ROWS);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 26px ${font}`;
    ctx.fillText(text, COLS / 2, ROWS / 2 + 1);
    const { data } = ctx.getImageData(0, 0, COLS, ROWS);
    return Float32Array.from({ length: COLS * ROWS }, (_, i) => data[i * 4 + 3] / 255);
  });

  const shots = stops.map((stop) => {
    if (!stop.screen) return null;
    const { element, ctx } = canvas(SW, SH);
    ctx.fillStyle = "#1c1a18";
    ctx.fillRect(0, 0, SW, SH);
    ctx.fillStyle = stop.color;
    ctx.fillRect(0, 0, SW, BAR);
    ctx.fillStyle = "#151413";
    ctx.font = `700 34px ${font}`;
    ctx.textBaseline = "middle";
    ctx.fillText(stop.screen.title, 28, BAR / 2 + 2, SW - 200);
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(SW - 34 - k * 34, BAR / 2, 9, 0, 7);
      ctx.fill();
    }
    const image = new Image();
    image.onload = () => {
      // Always show the full width. Tall shots are cut at the bottom; under wide ones the
      // last row of pixels is stretched down, which continues the page's own background.
      const height = Math.round((image.height * SW) / image.width);
      ctx.drawImage(image, 0, BAR, SW, height);
      const rest = SH - BAR - height;
      if (rest > 0) ctx.drawImage(image, 0, image.height - 2, image.width, 1, 0, BAR + height, SW, rest);
      dirty = true;
    };
    image.src = optimized(stop.screen.image);
    return element;
  });

  function drawDots(ctx: CanvasRenderingContext2D, index: number, time: number, pulse: number) {
    const glyph = glyphs[index]!;
    const px = SW / COLS;
    const py = SH / ROWS;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#0d0c0b";
    ctx.fillRect(0, 0, SW, SH);
    ctx.fillStyle = stops[index].color;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const distance = Math.hypot(c - COLS / 2, (r - ROWS / 2) * 1.05);
        const wave = 0.5 + 0.5 * Math.sin(distance * 0.42 - time * 2.6);
        let value = glyph[r * COLS + c] * (0.62 + 0.3 * wave) + 0.09 + 0.16 * wave * wave;
        if (pulse > 0) value += Math.max(0, 1 - Math.abs(distance - pulse * 42) / 5) * 0.6;
        ctx.globalAlpha = Math.min(1, 0.25 + value);
        ctx.beginPath();
        ctx.arc((c + 0.5) * px, (r + 0.5) * py, Math.min(0.95, value) * px * 0.5, 0, 6.3);
        ctx.fill();
      }
    ctx.globalAlpha = 1;
  }

  /** @returns whether the canvas changed and the texture needs an upload. */
  function draw(position: number, time: number, pulse: number): boolean {
    const i = Math.min(stops.length - 1, Math.floor(position + 1e-4));
    const j = Math.min(stops.length - 1, i + 1);
    const progress = j === i ? 0 : Math.max(0, position - i);
    const still = shots[i] && (progress < 0.001 || shots[j]);
    if (still && !dirty && Math.abs(position - last) < 1e-4) return false;
    dirty = false;
    last = position;

    if (shots[i]) out.ctx.drawImage(shots[i]!, 0, 0);
    else drawDots(out.ctx, i, time, pulse);

    if (progress > 0.001) {
      let next = shots[j];
      if (!next) {
        drawDots(buffer.ctx, j, time, pulse);
        next = buffer.element;
      }
      const strips = 20;
      const w = SW / strips;
      for (let k = 0; k < strips; k++) {
        const local = Math.min(1, Math.max(0, progress * 1.9 - (k / strips) * 0.9));
        const h = SH * (1 - (1 - local) ** 3);
        if (h < 1) continue;
        const y = k % 2 ? SH - h : 0;
        out.ctx.drawImage(next, k * w, y, w, h, k * w, y, w + 0.5, h);
        if (local < 1) {
          out.ctx.fillStyle = stops[j].color;
          out.ctx.fillRect(k * w, k % 2 ? y : h - 5, w, 5);
        }
      }
    }
    return true;
  }

  return { canvas: out.element, draw };
}
