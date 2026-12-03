import { formatExifDate } from "./dates";

type PiexifStatic = {
  ImageIFD: { Software: number; DateTime: number; ImageWidth: number; ImageLength: number };
  ExifIFD: { DateTimeOriginal: number; PixelXDimension: number; PixelYDimension: number };
  dump: (data: Record<string, unknown>) => string;
  insert: (exif: string, jpeg: string) => string;
  load: (jpeg: string) => {
    "0th"?: Record<string, string | number>;
    Exif?: Record<string, string | number>;
  };
};

const SOFTWARE = "KINO LUX CAM 35mm";

export type ExifDate = {
  iso: string;
  time: string | null;
};

export async function embedExif(
  dataUrl: string,
  when: Date,
  pixels?: { width: number; height: number },
): Promise<Blob> {
  const plain = dataUrlToBlob(dataUrl);
  try {
    const piexif = await loadPiexif();
    if (!piexif) return plain;
    const stamp = formatExifDate(when);
    const zeroth: Record<number, string | number> = {};
    const exif: Record<number, string | number> = {};
    zeroth[piexif.ImageIFD.Software] = SOFTWARE;
    zeroth[piexif.ImageIFD.DateTime] = stamp;
    exif[piexif.ExifIFD.DateTimeOriginal] = stamp;
    if (pixels && pixels.width > 0 && pixels.height > 0) {
      zeroth[piexif.ImageIFD.ImageWidth] = pixels.width;
      zeroth[piexif.ImageIFD.ImageLength] = pixels.height;
      exif[piexif.ExifIFD.PixelXDimension] = pixels.width;
      exif[piexif.ExifIFD.PixelYDimension] = pixels.height;
    }
    const bytes = piexif.dump({ "0th": zeroth, Exif: exif, GPS: {} });
    const inserted = piexif.insert(bytes, dataUrl);
    return dataUrlToBlob(inserted);
  } catch {
    return plain;
  }
}

export async function readExifDate(file: Blob): Promise<ExifDate | null> {
  try {
    const piexif = await loadPiexif();
    if (!piexif) return null;
    const dataUrl = await blobToDataUrl(file);
    const loaded = piexif.load(dataUrl);
    const raw =
      readTag(loaded.Exif, piexif.ExifIFD.DateTimeOriginal) ??
      readTag(loaded["0th"], piexif.ImageIFD.DateTime);
    if (!raw) return null;
    const match = /(\d{4}):(\d{2}):(\d{2})(?:\s+(\d{2}):(\d{2}):(\d{2}))?/.exec(raw);
    if (!match) return null;
    return {
      iso: `${match[1]}-${match[2]}-${match[3]}`,
      time: match[4] ? `${match[4]}:${match[5]}:${match[6] ?? "00"}` : null,
    };
  } catch {
    return null;
  }
}

async function loadPiexif(): Promise<PiexifStatic | null> {
  try {
    const mod = await import("piexifjs");
    const candidate = ((mod as { default?: Partial<PiexifStatic> }).default ??
      (mod as unknown as Partial<PiexifStatic>)) as Partial<PiexifStatic>;
    if (
      typeof candidate.dump === "function" &&
      typeof candidate.insert === "function" &&
      typeof candidate.load === "function" &&
      candidate.ImageIFD &&
      candidate.ExifIFD
    ) {
      return candidate as PiexifStatic;
    }
  } catch {
    return null;
  }
  return null;
}

function readTag(bag: Record<string, string | number> | undefined, tag: number) {
  if (!bag) return null;
  const value = bag[tag] ?? bag[String(tag)];
  return typeof value === "string" ? value : null;
}

export function dataUrlToBlob(dataUrl: string) {
  const [head, body] = dataUrl.split(",");
  const mime = /data:(.*?);/.exec(head)?.[1] || "image/jpeg";
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mime });
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(blob);
  });
}
