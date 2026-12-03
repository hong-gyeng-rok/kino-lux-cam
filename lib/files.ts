import type { FilmFrame } from "./types";

export function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod/i.test(ua)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

export function downloadUrl(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function shareFrame(frame: FilmFrame) {
  if (isMobileDevice() && typeof navigator.share === "function") {
    const file = new File([frame.blob], frame.name, { type: "image/jpeg" });
    const allowed = !navigator.canShare || navigator.canShare({ files: [file] });
    if (allowed) {
      try {
        await navigator.share({ files: [file], title: frame.name });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
  }
  downloadUrl(frame.url, frame.name);
}
