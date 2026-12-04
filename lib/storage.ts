import { clampRecipe } from "./recipe";
import { isSaveResolutionId, type SaveResolutionId } from "./resolution";
import type { AspectId, Recipe, ZoomLevel } from "./types";

const KEY = "kino-lux-cam";

export type PersistedSettings = {
  recipe: Recipe;
  aspect: AspectId;
  grid: boolean;
  zoom: ZoomLevel;
  stampOn: boolean;
  shortYear: boolean;
  stampSize: number;
  activePreset: string;
  driveClientId: string;
  driveFolderId: string;
  driveAuto: boolean;
  saveResolution: SaveResolutionId;
  activeFilterId: string;
  activeFilterName: string;
  activeFilterBase: string;
};

const ASPECTS: AspectId[] = ["3:2", "4:3", "16:9", "1:1"];
const ZOOMS: ZoomLevel[] = [1, 1.5, 2];

export function loadSettings(fallback: PersistedSettings): PersistedSettings {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return fallback;
    const data = JSON.parse(raw) as Partial<PersistedSettings>;
    return {
      recipe: clampRecipe(data.recipe),
      aspect: ASPECTS.includes(data.aspect as AspectId) ? (data.aspect as AspectId) : fallback.aspect,
      grid: Boolean(data.grid),
      zoom: ZOOMS.includes(data.zoom as ZoomLevel) ? (data.zoom as ZoomLevel) : fallback.zoom,
      stampOn: data.stampOn !== false,
      shortYear: Boolean(data.shortYear),
      stampSize:
        typeof data.stampSize === "number"
          ? Math.min(160, Math.max(60, data.stampSize))
          : fallback.stampSize,
      activePreset: typeof data.activePreset === "string" ? data.activePreset : fallback.activePreset,
      driveClientId: typeof data.driveClientId === "string" ? data.driveClientId : "",
      driveFolderId: typeof data.driveFolderId === "string" ? data.driveFolderId : "",
      driveAuto: Boolean(data.driveAuto),
      saveResolution: isSaveResolutionId(data.saveResolution) ? data.saveResolution : fallback.saveResolution,
      activeFilterId: typeof data.activeFilterId === "string" ? data.activeFilterId : "",
      activeFilterName: typeof data.activeFilterName === "string" ? data.activeFilterName : "",
      activeFilterBase: typeof data.activeFilterBase === "string" ? data.activeFilterBase : "",
    };
  } catch {
    return fallback;
  }
}

export function saveSettings(settings: PersistedSettings) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private mode can reject storage. The session still works.
  }
}
