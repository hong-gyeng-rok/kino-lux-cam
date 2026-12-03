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
};

export function toUniforms(recipe: Recipe): RecipeUniforms {
  return {
    exposure: recipe.exposure,
    highlight: clamp(recipe.highlight / 100, 0, 1),
    warmth: clamp(recipe.warmth / 100, -1, 1),
    contrast: clamp(recipe.contrast / 100, 0.5, 1.5),
    matte: clamp(recipe.matte / 100, 0, 1),
    saturation: clamp(recipe.saturation / 100, -1, 1),
    grain: clamp(recipe.grain / 100, 0, 1),
    grainSize: clamp(recipe.grainSize / 100, 0.5, 3),
    vignette: clamp(recipe.vignette / 100, 0, 1),
    lutStrength: clamp(recipe.lutStrength / 100, 0, 1),
  };
}

export function clampRecipe(input: Partial<Recipe> | null | undefined): Recipe {
  const source = input ?? {};
  const next = { ...NEUTRAL_RECIPE };
  for (const field of RECIPE_FIELDS) {
    const value = source[field.key];
    if (typeof value === "number" && Number.isFinite(value)) {
      next[field.key] = clamp(value, field.min, field.max);
    }
  }
  if (typeof source.lutStrength === "number" && Number.isFinite(source.lutStrength)) {
    next.lutStrength = clamp(source.lutStrength, 0, 100);
  }
  return next;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
