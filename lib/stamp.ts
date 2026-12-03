const STAMP = "#FF6A1A";
const DIGIT_W = 62;
const DIGIT_H = 96;
const GAP = 10;
const PAD = 42;

const SEGS: Record<string, number[]> = {
  "0": [0, 1, 2, 3, 4, 5],
  "1": [1, 2],
  "2": [0, 1, 6, 4, 3],
  "3": [0, 1, 6, 2, 3],
  "4": [5, 6, 1, 2],
  "5": [0, 5, 6, 2, 3],
  "6": [0, 5, 6, 2, 3, 4],
  "7": [0, 1, 2],
  "8": [0, 1, 2, 3, 4, 5, 6],
  "9": [0, 1, 2, 3, 5, 6],
};

export type StampMetrics = { w: number; h: number };

export function measureStamp(text: string): StampMetrics {
  const source = text.length > 0 ? text : " ";
  let width = PAD * 2;
  for (let index = 0; index < source.length; index += 1) {
    width += glyphWidth(source[index]);
    if (index < source.length - 1) width += GAP;
  }
  return { w: Math.max(8, Math.ceil(width)), h: PAD * 2 + DIGIT_H };
}

export function placeStamp(
  frameW: number,
  frameH: number,
  sizePct: number,
  metrics: StampMetrics,
) {
  const scale = Math.min(160, Math.max(60, sizePct)) / 100;
  let height = 0.092 * scale;
  let width = (height * frameH * (metrics.w / metrics.h)) / Math.max(1, frameW);
  const maxWidth = 0.92;
  if (width > maxWidth) {
    const fit = maxWidth / width;
    width = maxWidth;
    height *= fit;
  }
  const marginX = 0.036;
  const marginY = 0.042;
  const x = Math.max(0.02, 1 - marginX - width);
  return { x, y: marginY, w: width, h: height };
}

let cachedKey = "";
let cachedCanvas: HTMLCanvasElement | null = null;

export function renderStamp(text: string) {
  const metrics = measureStamp(text);
  const key = `${text}|${metrics.w}x${metrics.h}`;
  if (typeof document === "undefined") {
    return { canvas: null, metrics, key };
  }
  if (!cachedCanvas) cachedCanvas = document.createElement("canvas");
  if (cachedKey !== key) {
    cachedCanvas.width = metrics.w;
    cachedCanvas.height = metrics.h;
    const ctx = cachedCanvas.getContext("2d");
    if (!ctx) return { canvas: cachedCanvas, metrics, key };
    ctx.clearRect(0, 0, metrics.w, metrics.h);
    ctx.save();
    ctx.shadowColor = "rgba(255, 106, 26, 0.95)";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "rgba(255, 106, 26, 0.92)";
    drawText(ctx, text);
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.fillStyle = STAMP;
    drawText(ctx, text);
    cachedKey = key;
  }
  return { canvas: cachedCanvas, metrics, key };
}

function drawText(ctx: CanvasRenderingContext2D, text: string) {
  let x = PAD;
  const y = PAD;
  const source = text.length > 0 ? text : " ";
  for (const ch of source) {
    drawGlyph(ctx, ch, x, y, glyphWidth(ch), DIGIT_H);
    x += glyphWidth(ch) + GAP;
  }
}

function glyphWidth(ch: string) {
  if (ch === "." || ch === "'" || ch === "’" || ch === "`" || ch === " ") return 28;
  return DIGIT_W;
}

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  ch: string,
  x: number,
  y: number,
  cw: number,
  chh: number,
) {
  if (ch === "." || ch === "．" || ch === "·") {
    const size = Math.max(8, cw * 0.42);
    ctx.fillRect(x + (cw - size) / 2, y + chh - size - 2, size, size);
    return;
  }
  if (ch === "'" || ch === "’" || ch === "`") {
    const size = Math.max(7, cw * 0.36);
    ctx.fillRect(x + (cw - size) / 2, y + 4, size, size * 1.7);
    return;
  }
  const segs = SEGS[ch];
  if (!segs) return;
  const thickness = Math.max(7, cw * 0.2);
  const inset = thickness * 0.65;
  const mid = y + chh / 2;
  const rects: Record<number, [number, number, number, number]> = {
    0: [x + inset, y, cw - inset * 2, thickness],
    1: [x + cw - thickness, y + inset * 0.4, thickness, chh / 2 - inset * 0.2],
    2: [x + cw - thickness, mid + inset * 0.15, thickness, chh / 2 - inset * 0.45],
    3: [x + inset, y + chh - thickness, cw - inset * 2, thickness],
    4: [x, mid + inset * 0.15, thickness, chh / 2 - inset * 0.45],
    5: [x, y + inset * 0.4, thickness, chh / 2 - inset * 0.2],
    6: [x + inset, mid - thickness / 2, cw - inset * 2, thickness],
  };
  for (const id of segs) {
    const rect = rects[id];
    ctx.fillRect(rect[0], rect[1], rect[2], rect[3]);
  }
}
