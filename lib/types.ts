export type AspectId = "3:2" | "4:3" | "16:9" | "1:1";

export const ASPECTS: { id: AspectId; w: number; h: number; label: string }[] = [
  { id: "3:2", w: 3, h: 2, label: "3:2" },
  { id: "4:3", w: 4, h: 3, label: "4:3" },
  { id: "16:9", w: 16, h: 9, label: "16:9" },
  { id: "1:1", w: 1, h: 1, label: "1:1" },
];

export function aspectRatio(id: AspectId) {
  const found = ASPECTS.find((item) => item.id === id) ?? ASPECTS[0];
  return found.w / found.h;
}

export type Facing = "environment" | "user";

export type SensorState = "connecting" | "live" | "sim" | "still" | "idle";

export type SourceMode = "live" | "sim" | "still" | "idle";

export type TabId = "film" | "recipe" | "date" | "drive";

export type ZoomLevel = 1 | 1.5 | 2;

export type Lut3D = {
  title: string;
  size: number;
  domainMin: [number, number, number];
  domainMax: [number, number, number];
  /** RGBA, red index fastest, then green, then blue. Matches .cube order and TEXTURE_3D. */
  data: Uint8Array;
};

export type Recipe = {
  exposure: number;
  /** Highlight shoulder rolloff, 0–100. Distinct from the bipolar `highlights` lift. */
  highlight: number;
  warmth: number;
  contrast: number;
  matte: number;
  saturation: number;
  grain: number;
  grainSize: number;
  vignette: number;
  lutStrength: number;
  /** -100 crushes shadows, +100 lifts them. */
  shadows: number;
  /** -100 pulls highlights down, +100 opens them. */
  highlights: number;
  vibrance: number;
  /** -100 green, +100 magenta. */
  tint: number;
  halation: number;
  bloom: number;
  splitShadowHue: number;
  splitShadow: number;
  splitHighlightHue: number;
  splitHighlight: number;
};

export type FilterBase =
  | { type: "none" }
  | { type: "builtin"; presetId: string }
  | { type: "cube"; fileName: string; lut: Lut3D };

export type CustomFilter = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  base: FilterBase;
  grade: Recipe;
};

export type FilmFrame = {
  id: string;
  name: string;
  url: string;
  blob: Blob;
  takenAt: number;
};

export type CustomLut = {
  id: string;
  fileName: string;
  lut: Lut3D;
};
