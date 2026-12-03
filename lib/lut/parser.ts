import type { Lut3D } from "../types";

export class LutParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LutParseError";
  }
}

const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

export function parseCube(text: string, fallbackTitle = "Custom LUT"): Lut3D {
  let title = fallbackTitle;
  let size = 0;
  let domainMin: [number, number, number] = [0, 0, 0];
  let domainMax: [number, number, number] = [1, 1, 1];
  let saw1D = false;
  const values: number[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    if (/^TITLE\b/i.test(line)) {
      const quoted = line.match(/^TITLE\s+"([^"]*)"/i);
      const plain = line.match(/^TITLE\s+(.+)$/i);
      title = (quoted?.[1] ?? plain?.[1] ?? title).trim().replace(/^"|"$/g, "") || title;
      continue;
    }

    if (/^LUT_3D_SIZE\b/i.test(line)) {
      const parsed = Number(line.split(/\s+/)[1]);
      if (!Number.isInteger(parsed) || parsed < 2 || parsed > 64) {
        throw new LutParseError("LUT 크기가 올바르지 않습니다.");
      }
      size = parsed;
      continue;
    }

    if (/^LUT_1D_SIZE\b/i.test(line)) {
      saw1D = true;
      continue;
    }

    if (/^DOMAIN_MIN\b/i.test(line)) {
      domainMin = readDomain(line, "DOMAIN_MIN");
      continue;
    }

    if (/^DOMAIN_MAX\b/i.test(line)) {
      domainMax = readDomain(line, "DOMAIN_MAX");
      continue;
    }

    const parts = line.split(/\s+/);
    if (parts.length >= 3 && parts.slice(0, 3).every((part) => NUMBER.test(part))) {
      values.push(Number(parts[0]), Number(parts[1]), Number(parts[2]));
    }
  }

  if (!size) {
    throw new LutParseError(
      saw1D ? "1D LUT는 지원하지 않습니다." : "LUT_3D_SIZE가 없습니다.",
    );
  }

  const count = size * size * size;
  if (values.length < count * 3) {
    throw new LutParseError("LUT 데이터가 부족합니다.");
  }

  const data = new Uint8Array(count * 4);
  for (let index = 0; index < count; index += 1) {
    data[index * 4] = quantize(values[index * 3]);
    data[index * 4 + 1] = quantize(values[index * 3 + 1]);
    data[index * 4 + 2] = quantize(values[index * 3 + 2]);
    data[index * 4 + 3] = 255;
  }

  return { title, size, domainMin, domainMax, data };
}

export function bakeLut(
  size: number,
  title: string,
  map: (rgb: [number, number, number]) => [number, number, number],
): Lut3D {
  const data = new Uint8Array(size * size * size * 4);
  let offset = 0;
  for (let blue = 0; blue < size; blue += 1) {
    for (let green = 0; green < size; green += 1) {
      for (let red = 0; red < size; red += 1) {
        const rgb = map([
          red / (size - 1),
          green / (size - 1),
          blue / (size - 1),
        ]);
        data[offset++] = quantize(rgb[0]);
        data[offset++] = quantize(rgb[1]);
        data[offset++] = quantize(rgb[2]);
        data[offset++] = 255;
      }
    }
  }
  return {
    title,
    size,
    domainMin: [0, 0, 0],
    domainMax: [1, 1, 1],
    data,
  };
}

function readDomain(line: string, label: string): [number, number, number] {
  const parts = line.split(/\s+/).slice(1).map(Number);
  if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) {
    throw new LutParseError(`${label} 형식이 올바르지 않습니다.`);
  }
  return [parts[0], parts[1], parts[2]];
}

function quantize(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(255, Math.round(value * 255)));
}
