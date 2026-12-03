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
