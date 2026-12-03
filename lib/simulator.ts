import { aspectRatio, type AspectId } from "./types";

const PREVIEW_LONG = 960;

export function syncSimulatorSize(canvas: HTMLCanvasElement, aspect: AspectId, longEdge = PREVIEW_LONG) {
  const ratio = aspectRatio(aspect);
  let width: number;
  let height: number;
  if (ratio >= 1) {
    width = longEdge;
    height = Math.max(2, Math.round(longEdge / ratio));
  } else {
    height = longEdge;
    width = Math.max(2, Math.round(longEdge * ratio));
  }
  width -= width % 2;
  height -= height % 2;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

export function drawSimulator(ctx: CanvasRenderingContext2D, time: number) {
  const { width: w, height: h } = ctx.canvas;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#6EA6D8");
  sky.addColorStop(0.42, "#F6C9A8");
  sky.addColorStop(0.68, "#C98462");
  sky.addColorStop(1, "#6A4634");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sx = w * (0.7 + Math.sin(time * 0.35) * 0.06);
  const sy = h * (0.24 + Math.cos(time * 0.28) * 0.03);
  const sun = ctx.createRadialGradient(sx, sy, 8, sx, sy, w * 0.22);
  sun.addColorStop(0, "#FFF6D4");
  sun.addColorStop(0.35, "#FFB15A");
  sun.addColorStop(1, "rgba(255, 106, 26, 0)");
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sx, sy, w * 0.22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  for (let i = 0; i < 4; i += 1) {
    const cx = ((w * (0.15 + i * 0.22) + time * 28) % (w + 160)) - 80;
    const cy = h * (0.16 + (i % 3) * 0.06);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 54 + i * 8, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const chart = ["#E23B3B", "#E28A2B", "#E6D23B", "#3BA35A", "#3B6FE2", "#7A3BE2", "#F4F1EA", "#1A1A1A"];
  chart.forEach((color, index) => {
    ctx.fillStyle = color;
    ctx.fillRect(w * 0.045, h * 0.07 + index * h * 0.048, w * 0.09, h * 0.042);
  });

  const px = w * (0.34 + Math.sin(time * 0.6) * 0.015);
  const py = h * 0.46;
  const skin = ctx.createRadialGradient(px - 10, py - 12, 8, px, py, w * 0.13);
  skin.addColorStop(0, "#F6C7AE");
  skin.addColorStop(0.62, "#C6866A");
  skin.addColorStop(1, "rgba(120, 64, 48, 0)");
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(px, py, w * 0.13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2F6B45";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.74);
  for (let x = 0; x <= w; x += 6) {
    const y =
      h * 0.7 +
      Math.sin(x * 0.012 + time * 0.4) * h * 0.015 +
      Math.sin(x * 0.004) * h * 0.045;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();

  const buildings = ["#C4493A", "#E6C07B", "#3D5A80", "#E07A3D", "#7A9E7E", "#F2E8D5", "#8C4A3A", "#D7D2C8"];
  for (let i = 0; i < buildings.length; i += 1) {
    const bw = w * 0.075;
    const bx = w * 0.18 + i * bw * 1.02;
    const bh = h * (0.16 + (i % 4) * 0.055);
    const by = h * 0.66 - bh + Math.sin(time * 0.8 + i) * 1.5;
    ctx.fillStyle = buildings[i];
    ctx.fillRect(bx, by, bw, bh + h * 0.2);
    ctx.fillStyle = "rgba(255, 214, 140, 0.9)";
    for (let wy = by + 8; wy < h * 0.64; wy += 16) {
      for (let wx = bx + 6; wx < bx + bw - 8; wx += 14) {
        if ((i + Math.floor(wy / 16) + Math.floor(time * 2)) % 4 !== 0) {
          ctx.fillRect(wx, wy, 6, 8);
        }
      }
    }
  }

  for (let i = 0; i < 16; i += 1) {
    const value = Math.round((i / 15) * 255);
    ctx.fillStyle = `rgb(${value},${value},${value})`;
    ctx.fillRect((w * i) / 16, h * 0.9, w / 16 + 1, h * 0.1);
  }
}
