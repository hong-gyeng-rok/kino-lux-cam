export type SaveResolutionId = "vga" | "1mp" | "2mp" | "3mp" | "5mp" | "full";

export type SaveResolution = {
  id: SaveResolutionId;
  label: string;
  detail: string;
  /** Long edge at 4:3. Other aspects keep this edge and derive the short side. */
  longEdge: number;
  quality: number;
  /** 0 keeps the current grade. Higher values add compact-digicam sharpening and chroma noise. */
  digicam: number;
};

export const SAVE_RESOLUTIONS: SaveResolution[] = [
  { id: "vga", label: "VGA", detail: "0.3MP", longEdge: 640, quality: 0.76, digicam: 1 },
  { id: "1mp", label: "1MP", detail: "1MP", longEdge: 1152, quality: 0.8, digicam: 0.78 },
  { id: "2mp", label: "2MP", detail: "2MP", longEdge: 1600, quality: 0.84, digicam: 0.55 },
  { id: "3mp", label: "3MP", detail: "3MP", longEdge: 2048, quality: 0.86, digicam: 0.34 },
  { id: "5mp", label: "5MP", detail: "5MP", longEdge: 2560, quality: 0.9, digicam: 0.16 },
  { id: "full", label: "Full", detail: "최대", longEdge: 4096, quality: 0.92, digicam: 0 },
];

const IDS = new Set(SAVE_RESOLUTIONS.map((item) => item.id));

export function isSaveResolutionId(value: unknown): value is SaveResolutionId {
  return typeof value === "string" && IDS.has(value as SaveResolutionId);
}

export function savePreset(id: SaveResolutionId) {
  return SAVE_RESOLUTIONS.find((item) => item.id === id) ?? SAVE_RESOLUTIONS[2];
}

export function outputSize(
  aspect: number,
  preset: SaveResolution,
  sourceLong: number,
  glCap: number,
) {
  const wanted = preset.id === "full" ? Math.min(preset.longEdge, Math.max(2, sourceLong)) : preset.longEdge;
  const long = Math.max(2, Math.min(glCap, wanted));
  let width: number;
  let height: number;
  if (aspect >= 1) {
    width = long;
    height = Math.round(long / aspect);
  } else {
    height = long;
    width = Math.round(long * aspect);
  }
  width -= width % 2;
  height -= height % 2;
  return { width: Math.max(2, width), height: Math.max(2, height) };
}
