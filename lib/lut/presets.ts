import { NEUTRAL_RECIPE } from "../recipe";
import type { Lut3D, Recipe } from "../types";
import { bakeLut } from "./parser";

type RGB = [number, number, number];

export type FilmPreset = {
  id: string;
  title: string;
  blurb: string;
  swatch: string;
  recipe: Recipe;
  lut: Lut3D;
};

const SIZE = 33;

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function luma(rgb: RGB) {
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

function saturate(rgb: RGB, amount: number): RGB {
  const gray = luma(rgb);
  return rgb.map((channel) => clamp01(gray + (channel - gray) * amount)) as RGB;
}

function contrast(rgb: RGB, amount: number, pivot = 0.5): RGB {
  return rgb.map((channel) => clamp01((channel - pivot) * amount + pivot)) as RGB;
}

function smooth(value: number, edge0: number, edge1: number) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function portra(rgb: RGB): RGB {
  let red = rgb[0] * 1.08 + 0.035;
  let green = rgb[1] * 0.98 + 0.03;
  const blue = rgb[2] * 0.86 + 0.02;
  const light = luma([red, green, blue]);
  const shadow = 1 - smooth(light, 0.15, 0.55);
  green += shadow * 0.05;
  const highlight = smooth(light, 0.45, 0.9);
  red += highlight * 0.08;
  green += highlight * 0.03;
  const next = contrast(saturate([red, green, blue], 0.86), 0.9, 0.48);
  return next;
}

function cinestill(rgb: RGB): RGB {
  const light = luma(rgb);
  const shadow = 1 - smooth(light, 0.05, 0.5);
  const highlight = smooth(light, 0.45, 0.92);
  let red = rgb[0] * 1.05;
  let green = rgb[1] * 0.96;
  let blue = rgb[2] * 0.92;
  red -= shadow * 0.04;
  green += shadow * 0.07;
  blue += shadow * 0.16;
  red += highlight * 0.18;
  green += highlight * 0.05;
  blue -= highlight * 0.04;
  if (rgb[0] > 0.55 && rgb[0] > rgb[2] + 0.08) {
    red += 0.14 * smooth(rgb[0], 0.55, 1);
  }
  return contrast(saturate([red, green, blue], 1.08), 1.16, 0.46);
}

function hp5(rgb: RGB): RGB {
  const silver = clamp01(rgb[0] * 0.3 + rgb[1] * 0.52 + rgb[2] * 0.18);
  const curved =
    silver < 0.5
      ? Math.pow(silver * 2, 1.18) / 2
      : 1 - Math.pow((1 - silver) * 2, 1.12) / 2;
  const tone = clamp01(curved);
  return [tone, tone, tone];
}

function grPositive(rgb: RGB): RGB {
  const punched = contrast(rgb, 1.34, 0.45).map((channel) =>
    clamp01((channel - 0.04) * 1.06),
  ) as RGB;
  const vivid = saturate(punched, 1.32);
  vivid[0] = clamp01(vivid[0] * 0.98);
  vivid[2] = clamp01(vivid[2] * 1.08 + 0.01);
  return vivid;
}

function identity(rgb: RGB): RGB {
  return [clamp01(rgb[0]), clamp01(rgb[1]), clamp01(rgb[2])];
}

function recipe(partial: Partial<Recipe>): Recipe {
  return { ...NEUTRAL_RECIPE, ...partial };
}

export const FILM_PRESETS: FilmPreset[] = [
  {
    id: "portra",
    title: "Portra 400",
    blurb: "따뜻한 피부, 부드러운 하이라이트",
    swatch: "#E7A27A",
    recipe: recipe({
      exposure: 0.15,
      highlight: 58,
      warmth: 26,
      contrast: 92,
      matte: 18,
      saturation: -6,
      grain: 18,
      grainSize: 145,
      vignette: 24,
    }),
    lut: bakeLut(SIZE, "Portra 400", portra),
  },
  {
    id: "cinestill",
    title: "Cinestill 800T",
    blurb: "텅스텐 할레이션, 틸 섀도",
    swatch: "#2F8F9A",
    recipe: recipe({
      exposure: -0.05,
      highlight: 72,
      warmth: -8,
      contrast: 112,
      matte: 10,
      saturation: 8,
      grain: 34,
      grainSize: 170,
      vignette: 42,
    }),
    lut: bakeLut(SIZE, "Cinestill 800T", cinestill),
  },
  {
    id: "hp5",
    title: "Ilford HP5",
    blurb: "흑백, 은빛 콘트라스트",
    swatch: "#C8C8C8",
    recipe: recipe({
      exposure: 0.05,
      highlight: 36,
      warmth: 0,
      contrast: 118,
      matte: 16,
      saturation: 0,
      grain: 48,
      grainSize: 150,
      vignette: 36,
    }),
    lut: bakeLut(SIZE, "Ilford HP5", hp5),
  },
  {
    id: "gr",
    title: "Ricoh GR Positive",
    blurb: "진한 포지티브, 또렷한 색",
    swatch: "#DE1A1A",
    recipe: recipe({
      exposure: 0,
      highlight: 28,
      warmth: -6,
      contrast: 122,
      matte: 2,
      saturation: 12,
      grain: 12,
      grainSize: 110,
      vignette: 18,
    }),
    lut: bakeLut(SIZE, "Ricoh GR Positive", grPositive),
  },
  {
    id: "standard",
    title: "Standard",
    blurb: "보정 없는 센서 색",
    swatch: "#F4F1EA",
    recipe: { ...NEUTRAL_RECIPE },
    lut: bakeLut(SIZE, "Standard", identity),
  },
];

const byId = new Map(FILM_PRESETS.map((preset) => [preset.id, preset]));

export function presetById(id: string) {
  return byId.get(id) ?? null;
}

export const DEFAULT_PRESET_ID = "portra";
