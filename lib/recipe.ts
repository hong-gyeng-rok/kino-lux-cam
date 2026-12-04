import type { Recipe } from "./types";

export const NEUTRAL_RECIPE: Recipe = {
  exposure: 0,
  highlight: 0,
  warmth: 0,
  contrast: 100,
  matte: 0,
  saturation: 0,
  grain: 0,
  grainSize: 100,
  vignette: 0,
  lutStrength: 100,
  shadows: 0,
  highlights: 0,
  vibrance: 0,
  tint: 0,
  halation: 0,
  bloom: 0,
  splitShadowHue: 200,
  splitShadow: 0,
  splitHighlightHue: 36,
  splitHighlight: 0,
};

const BOUNDS: Record<keyof Recipe, { min: number; max: number }> = {
  exposure: { min: -2, max: 2 },
  highlight: { min: 0, max: 100 },
  warmth: { min: -100, max: 100 },
  contrast: { min: 50, max: 150 },
  matte: { min: 0, max: 100 },
  saturation: { min: -100, max: 100 },
  grain: { min: 0, max: 100 },
  grainSize: { min: 50, max: 300 },
  vignette: { min: 0, max: 100 },
  lutStrength: { min: 0, max: 100 },
  shadows: { min: -100, max: 100 },
  highlights: { min: -100, max: 100 },
  vibrance: { min: -100, max: 100 },
  tint: { min: -100, max: 100 },
  halation: { min: 0, max: 100 },
  bloom: { min: 0, max: 100 },
  splitShadowHue: { min: 0, max: 360 },
  splitShadow: { min: 0, max: 100 },
  splitHighlightHue: { min: 0, max: 360 },
  splitHighlight: { min: 0, max: 100 },
};

export type RecipeKey = keyof Recipe;

export type RecipeField = {
  key: Exclude<RecipeKey, "lutStrength">;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
};

export const RECIPE_FIELDS: RecipeField[] = [
  {
    key: "exposure",
    label: "노출",
    min: -2,
    max: 2,
    step: 0.05,
    format: (value) => `${value > 0 ? "+" : ""}${value.toFixed(2)} EV`,
  },
  {
    key: "highlight",
    label: "하이라이트 롤오프",
    min: 0,
    max: 100,
    step: 1,
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "warmth",
    label: "온기",
    min: -100,
    max: 100,
    step: 1,
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "contrast",
    label: "콘트라스트",
    min: 50,
    max: 150,
    step: 1,
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "matte",
    label: "매트 페이드",
    min: 0,
    max: 100,
    step: 1,
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "saturation",
    label: "채도",
    min: -100,
    max: 100,
    step: 1,
    format: (value) => (value <= -100 ? "-100 · 흑백" : `${Math.round(value)}`),
  },
  {
    key: "grain",
    label: "그레인",
    min: 0,
    max: 100,
    step: 1,
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "grainSize",
    label: "그레인 크기",
    min: 50,
    max: 300,
    step: 1,
    format: (value) => `${Math.round(value)}%`,
  },
  {
    key: "vignette",
    label: "비네팅",
    min: 0,
    max: 100,
    step: 1,
    format: (value) => `${Math.round(value)}`,
  },
];

export type RecipeUniforms = {
  exposure: number;
  highlight: number;
  warmth: number;
  contrast: number;
  matte: number;
  saturation: number;
  grain: number;
  grainSize: number;
  vignette: number;
  lutStrength: number;
  shadows: number;
  highlights: number;
  vibrance: number;
  tint: number;
  halation: number;
  bloom: number;
  splitShadow: [number, number, number];
  splitShadowAmt: number;
  splitHighlight: [number, number, number];
  splitHighlightAmt: number;
};

export type EditorField = {
  key: keyof Recipe;
  label: string;
  min: number;
  max: number;
  step: number;
  group: "톤" | "색" | "질감";
  hue?: boolean;
  format: (value: number) => string;
};

const signed = (value: number) => {
  const rounded = Math.round(value);
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
};

export const FILTER_EDITOR_FIELDS: EditorField[] = [
  {
    key: "exposure",
    label: "노출",
    min: -2,
    max: 2,
    step: 0.05,
    group: "톤",
    format: (value) => `${value > 0 ? "+" : ""}${value.toFixed(2)} EV`,
  },
  {
    key: "contrast",
    label: "콘트라스트",
    min: 50,
    max: 150,
    step: 1,
    group: "톤",
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "highlights",
    label: "하이라이트",
    min: -100,
    max: 100,
    step: 1,
    group: "톤",
    format: signed,
  },
  {
    key: "shadows",
    label: "섀도",
    min: -100,
    max: 100,
    step: 1,
    group: "톤",
    format: signed,
  },
  {
    key: "highlight",
    label: "하이라이트 롤오프",
    min: 0,
    max: 100,
    step: 1,
    group: "톤",
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "matte",
    label: "페이드",
    min: 0,
    max: 100,
    step: 1,
    group: "톤",
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "warmth",
    label: "색온도",
    min: -100,
    max: 100,
    step: 1,
    group: "색",
    format: (value) => {
      const rounded = Math.round(value);
      if (rounded > 0) return `+${rounded} 웜`;
      if (rounded < 0) return `${rounded} 쿨`;
      return "0";
    },
  },
  {
    key: "tint",
    label: "틴트",
    min: -100,
    max: 100,
    step: 1,
    group: "색",
    format: (value) => {
      const rounded = Math.round(value);
      if (rounded > 0) return `+${rounded} 마젠타`;
      if (rounded < 0) return `${rounded} 그린`;
      return "0";
    },
  },
  {
    key: "saturation",
    label: "채도",
    min: -100,
    max: 100,
    step: 1,
    group: "색",
    format: (value) => (value <= -100 ? "-100 · 흑백" : signed(value)),
  },
  {
    key: "vibrance",
    label: "비브런스",
    min: -100,
    max: 100,
    step: 1,
    group: "색",
    format: signed,
  },
  {
    key: "splitShadow",
    label: "스플릿 섀도",
    min: 0,
    max: 100,
    step: 1,
    group: "색",
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "splitShadowHue",
    label: "섀도 색",
    min: 0,
    max: 360,
    step: 1,
    group: "색",
    hue: true,
    format: (value) => `${Math.round(value)}°`,
  },
  {
    key: "splitHighlight",
    label: "스플릿 하이라이트",
    min: 0,
    max: 100,
    step: 1,
    group: "색",
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "splitHighlightHue",
    label: "하이라이트 색",
    min: 0,
    max: 360,
    step: 1,
    group: "색",
    hue: true,
    format: (value) => `${Math.round(value)}°`,
  },
  {
    key: "grain",
    label: "그레인",
    min: 0,
    max: 100,
    step: 1,
    group: "질감",
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "grainSize",
    label: "그레인 크기",
    min: 50,
    max: 300,
    step: 1,
    group: "질감",
    format: (value) => `${Math.round(value)}%`,
  },
  {
    key: "vignette",
    label: "비네팅",
    min: 0,
    max: 100,
    step: 1,
    group: "질감",
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "halation",
    label: "할레이션",
    min: 0,
    max: 100,
    step: 1,
    group: "질감",
    format: (value) => `${Math.round(value)}`,
  },
  {
    key: "bloom",
    label: "블룸",
    min: 0,
    max: 100,
    step: 1,
    group: "질감",
    format: (value) => `${Math.round(value)}`,
  },
];

export function hueToRgb(hue: number): [number, number, number] {
  const h = ((hue % 360) + 360) % 360;
  const sector = 1 - Math.abs(((h / 60) % 2) - 1);
  let red = 0;
  let green = 0;
  let blue = 0;
  if (h < 60) [red, green, blue] = [1, sector, 0];
  else if (h < 120) [red, green, blue] = [sector, 1, 0];
  else if (h < 180) [red, green, blue] = [0, 1, sector];
  else if (h < 240) [red, green, blue] = [0, sector, 1];
  else if (h < 300) [red, green, blue] = [sector, 0, 1];
  else [red, green, blue] = [1, 0, sector];
  return [red, green, blue];
}

export function toUniforms(recipe: Recipe): RecipeUniforms {
  return {
    exposure: recipe.exposure ?? 0,
    highlight: clamp((recipe.highlight ?? 0) / 100, 0, 1),
    warmth: clamp((recipe.warmth ?? 0) / 100, -1, 1),
    contrast: clamp((recipe.contrast ?? 100) / 100, 0.5, 1.5),
    matte: clamp((recipe.matte ?? 0) / 100, 0, 1),
    saturation: clamp((recipe.saturation ?? 0) / 100, -1, 1),
    grain: clamp((recipe.grain ?? 0) / 100, 0, 1),
    grainSize: clamp((recipe.grainSize ?? 100) / 100, 0.5, 3),
    vignette: clamp((recipe.vignette ?? 0) / 100, 0, 1),
    lutStrength: clamp((recipe.lutStrength ?? 100) / 100, 0, 1),
    shadows: clamp((recipe.shadows ?? 0) / 100, -1, 1),
    highlights: clamp((recipe.highlights ?? 0) / 100, -1, 1),
    vibrance: clamp((recipe.vibrance ?? 0) / 100, -1, 1),
    tint: clamp((recipe.tint ?? 0) / 100, -1, 1),
    halation: clamp((recipe.halation ?? 0) / 100, 0, 1),
    bloom: clamp((recipe.bloom ?? 0) / 100, 0, 1),
    splitShadow: hueToRgb(recipe.splitShadowHue ?? NEUTRAL_RECIPE.splitShadowHue),
    splitShadowAmt: clamp((recipe.splitShadow ?? 0) / 100, 0, 1),
    splitHighlight: hueToRgb(recipe.splitHighlightHue ?? NEUTRAL_RECIPE.splitHighlightHue),
    splitHighlightAmt: clamp((recipe.splitHighlight ?? 0) / 100, 0, 1),
  };
}

export function clampRecipe(input: Partial<Recipe> | null | undefined): Recipe {
  const source = input ?? {};
  const next = { ...NEUTRAL_RECIPE };
  for (const key of Object.keys(BOUNDS) as (keyof Recipe)[]) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      const bound = BOUNDS[key];
      next[key] = clamp(value, bound.min, bound.max);
    }
  }
  return next;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
