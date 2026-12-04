import { FILM_PRESETS, presetById } from "./lut/presets";
import { clampRecipe } from "./recipe";
import { openDb } from "./idb";
import type { CustomFilter, FilterBase, Lut3D, Recipe } from "./types";

const STORE = "filters";
const FILE_KIND = "kino-lux-filter";
const MAX_CUBE_BYTES = 64 * 64 * 64 * 4;

export type FilterDraft = {
  mode: "create" | "edit";
  id: string | null;
  name: string;
  base: FilterBase;
  snapshot: {
    recipe: Recipe;
    filterId: string;
    lutId: string;
  };
};

export function standardLut(): Lut3D {
  return presetById("standard")?.lut ?? FILM_PRESETS[0].lut;
}

export function resolveFilterBase(base: FilterBase): Lut3D {
  if (base.type === "builtin") return presetById(base.presetId)?.lut ?? standardLut();
  if (base.type === "cube") return base.lut;
  return standardLut();
}

export function filterBaseKey(base: FilterBase) {
  if (base.type === "none") return "none";
  if (base.type === "builtin") return `builtin:${base.presetId}`;
  return "cube";
}

export function lutForBaseKey(key: string): Lut3D | null {
  if (key === "none") return standardLut();
  if (key.startsWith("builtin:")) return presetById(key.slice("builtin:".length))?.lut ?? null;
  return null;
}

export function baseLabel(base: FilterBase) {
  if (base.type === "none") return "LUT 없음";
  if (base.type === "builtin") return presetById(base.presetId)?.title ?? "내장 LUT";
  return base.lut.title || base.fileName || "CUBE";
}

export function filterSwatch(recipe: Recipe) {
  const warm = clamp(recipe.warmth, -100, 100);
  const red = clamp(150 + warm * 0.85, 40, 230);
  const green = clamp(128 - recipe.tint * 0.35, 40, 210);
  const blue = clamp(150 - warm * 0.75, 40, 220);
  return `rgb(${Math.round(red)} ${Math.round(green)} ${Math.round(blue)})`;
}

export function uniqueFilterName(base: string, existing: string[]) {
  const cleaned = base.trim().slice(0, 40) || "필터";
  const names = new Set(existing);
  if (!names.has(cleaned)) return cleaned;
  let index = 2;
  while (names.has(`${cleaned} ${index}`)) index += 1;
  return `${cleaned} ${index}`.slice(0, 40);
}

export function cloneBase(base: FilterBase): FilterBase {
  if (base.type === "cube") {
    return { type: "cube", fileName: base.fileName, lut: base.lut };
  }
  if (base.type === "builtin") return { type: "builtin", presetId: base.presetId };
  return { type: "none" };
}

export async function loadFilters(): Promise<CustomFilter[]> {
  const db = await openDb();
  try {
    const rows = await new Promise<unknown[]>((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result as unknown[]);
      request.onerror = () => reject(request.error);
    });
    return rows
      .map(asFilter)
      .filter((row): row is CustomFilter => Boolean(row))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } finally {
    db.close();
  }
}

export async function saveStoredFilter(filter: CustomFilter) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const request = db.transaction(STORE, "readwrite").objectStore(STORE).put(filter);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteStoredFilter(id: string) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const request = db.transaction(STORE, "readwrite").objectStore(STORE).delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export function serializeFilter(filter: CustomFilter) {
  return {
    kind: FILE_KIND,
    version: 1,
    name: filter.name,
    base: serializeBase(filter.base),
    grade: filter.grade,
  };
}

export function parseFilterFile(text: string): { name: string; base: FilterBase; grade: Recipe } {
  if (text.length > 2_500_000) throw new Error("필터 파일이 너무 큽니다.");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("필터 JSON을 읽지 못했습니다.");
  }
  if (!data || typeof data !== "object") throw new Error("필터 형식이 아닙니다.");
  const record = data as { kind?: unknown; version?: unknown; name?: unknown; base?: unknown; grade?: unknown };
  if (record.kind !== FILE_KIND || record.version !== 1) throw new Error("이 앱의 필터 파일이 아닙니다.");
  const base = parseBase(record.base);
  if (!base) throw new Error("필터의 LUT 정보가 올바르지 않습니다.");
  const name = typeof record.name === "string" && record.name.trim() ? record.name.trim().slice(0, 40) : "가져온 필터";
  return { name, base, grade: clampRecipe(record.grade as Partial<Recipe>) };
}

export function downloadFilterFile(filter: CustomFilter) {
  const blob = new Blob([JSON.stringify(serializeFilter(filter), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${downloadName(filter.name)}.kino.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function serializeBase(base: FilterBase) {
  if (base.type === "none") return { type: "none" as const };
  if (base.type === "builtin") return { type: "builtin" as const, presetId: base.presetId };
  return {
    type: "cube" as const,
    fileName: base.fileName,
    lut: {
      title: base.lut.title,
      size: base.lut.size,
      domainMin: base.lut.domainMin,
      domainMax: base.lut.domainMax,
      data: encodeBytes(base.lut.data),
    },
  };
}

function parseBase(value: unknown): FilterBase | null {
  if (!value || typeof value !== "object") return null;
  const base = value as { type?: unknown; presetId?: unknown; fileName?: unknown; lut?: unknown };
  if (base.type === "none") return { type: "none" };
  if (base.type === "builtin") {
    const presetId = typeof base.presetId === "string" ? base.presetId : "";
    if (!presetById(presetId)) return { type: "none" };
    return { type: "builtin", presetId };
  }
  if (base.type !== "cube") return null;
  const lut = parseLut(base.lut);
  if (!lut) return null;
  const fileName = typeof base.fileName === "string" && base.fileName.trim() ? base.fileName : `${lut.title}.cube`;
  return { type: "cube", fileName, lut };
}

function parseLut(value: unknown): Lut3D | null {
  if (!value || typeof value !== "object") return null;
  const lut = value as {
    title?: unknown;
    size?: unknown;
    domainMin?: unknown;
    domainMax?: unknown;
    data?: unknown;
  };
  const size = lut.size;
  if (typeof size !== "number" || !Number.isInteger(size) || size < 2 || size > 64) return null;
  if (typeof lut.data !== "string") return null;
  let data: Uint8Array;
  try {
    data = decodeBytes(lut.data);
  } catch {
    return null;
  }
  if (data.length !== size * size * size * 4 || data.length > MAX_CUBE_BYTES) return null;
  const domainMin = readDomain(lut.domainMin) ?? [0, 0, 0];
  const domainMax = readDomain(lut.domainMax) ?? [1, 1, 1];
  const title = typeof lut.title === "string" && lut.title.trim() ? lut.title.trim() : "Custom LUT";
  return { title, size, domainMin, domainMax, data };
}

function readDomain(value: unknown): [number, number, number] | null {
  if (!Array.isArray(value) || value.length < 3) return null;
  const channels = value.slice(0, 3).map(Number);
  if (channels.some((channel) => !Number.isFinite(channel))) return null;
  return [channels[0], channels[1], channels[2]];
}

function asFilter(value: unknown): CustomFilter | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<CustomFilter>;
  if (typeof row.id !== "string") return null;
  const base = normalizeBase(row.base);
  if (!base) return null;
  const name = typeof row.name === "string" && row.name.trim() ? row.name.trim().slice(0, 40) : "필터";
  return {
    id: row.id,
    name,
    createdAt: typeof row.createdAt === "number" ? row.createdAt : 0,
    updatedAt: typeof row.updatedAt === "number" ? row.updatedAt : 0,
    base,
    grade: clampRecipe(row.grade),
  };
}

function normalizeBase(value: FilterBase | undefined): FilterBase | null {
  if (!value || typeof value !== "object") return null;
  if (value.type === "none") return { type: "none" };
  if (value.type === "builtin") {
    return presetById(value.presetId) ? { type: "builtin", presetId: value.presetId } : { type: "none" };
  }
  if (value.type !== "cube" || !value.lut) return null;
  const lut = value.lut;
  const size = lut.size;
  if (!Number.isInteger(size) || size < 2 || size > 64) return null;
  const data = toBytes(lut.data);
  if (!data || data.length !== size * size * size * 4) return null;
  return {
    type: "cube",
    fileName: value.fileName || `${lut.title || "Custom LUT"}.cube`,
    lut: {
      title: lut.title || "Custom LUT",
      size,
      domainMin: readDomain(lut.domainMin) ?? [0, 0, 0],
      domainMax: readDomain(lut.domainMax) ?? [1, 1, 1],
      data,
    },
  };
}

function toBytes(value: unknown) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (Array.isArray(value) && value.every((item) => typeof item === "number")) return Uint8Array.from(value);
  return null;
}

function encodeBytes(bytes: Uint8Array) {
  const chunk = 0x8000;
  let binary = "";
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function decodeBytes(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function downloadName(name: string) {
  const cleaned = name.trim().replace(/[\\/:*?"<>|]+/g, "").slice(0, 40);
  return cleaned || "filter";
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
