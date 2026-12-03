import type { FilmFrame } from "./types";

const DB_NAME = "kino-lux-cam";
const STORE = "frames";

type StoredFrame = {
  id: string;
  name: string;
  takenAt: number;
  blob: Blob;
};

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadStoredFrames(): Promise<FilmFrame[]> {
  const db = await openDb();
  try {
    const rows = await new Promise<StoredFrame[]>((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result as StoredFrame[]);
      request.onerror = () => reject(request.error);
    });
    return rows
      .filter((row) => row.blob instanceof Blob)
      .sort((a, b) => b.takenAt - a.takenAt)
      .map((row) => ({
        id: row.id,
        name: row.name,
        takenAt: row.takenAt,
        blob: row.blob,
        url: URL.createObjectURL(row.blob),
      }));
  } finally {
    db.close();
  }
}

export async function saveStoredFrame(frame: FilmFrame) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const record: StoredFrame = {
        id: frame.id,
        name: frame.name,
        takenAt: frame.takenAt,
        blob: frame.blob,
      };
      const request = db.transaction(STORE, "readwrite").objectStore(STORE).put(record);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function deleteStoredFrame(id: string) {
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
