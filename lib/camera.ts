import type { Facing } from "./types";

export async function openCamera(facing: Facing) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("이 브라우저는 카메라를 열 수 없습니다. HTTPS로 접속했는지 확인하세요.");
  }
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: facing },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 60, max: 60 },
    },
  });
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

export function cameraErrorMessage(error: unknown) {
  if (error instanceof Error && error.message && !("name" in error && error.name)) {
    if (error.message.includes("HTTPS") || error.message.includes("브라우저")) return error.message;
  }
  const name = error instanceof DOMException ? error.name : error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "카메라 권한이 없습니다. 권한을 허용하거나 아래 방법으로 촬영하세요.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "연결된 카메라를 찾지 못했습니다.";
  }
  if (name === "NotReadableError") {
    return "다른 앱이 카메라를 사용 중입니다.";
  }
  if (name === "SecurityError" || !window.isSecureContext) {
    return "카메라는 HTTPS에서만 열 수 있습니다.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "카메라를 열지 못했습니다.";
}

export async function pointCamera(
  track: MediaStreamTrack | undefined,
  x: number,
  y: number,
  exposureEv: number,
) {
  if (!track?.applyConstraints) return;
  const caps = track.getCapabilities?.() as MediaTrackCapabilities & {
    focusMode?: string[];
    exposureMode?: string[];
    exposureCompensation?: { min: number; max: number; step?: number };
    pointsOfInterest?: boolean;
  };
  const advanced: MediaTrackConstraintSet[] = [];
  if (caps?.focusMode?.includes("single-shot")) {
    advanced.push({ focusMode: "single-shot" } as MediaTrackConstraintSet);
  } else if (caps?.focusMode?.includes("continuous")) {
    advanced.push({ focusMode: "continuous" } as MediaTrackConstraintSet);
  }
  if (caps?.exposureMode?.includes("continuous")) {
    advanced.push({ exposureMode: "continuous" } as MediaTrackConstraintSet);
  }
  if (caps?.exposureCompensation) {
    const { min, max } = caps.exposureCompensation;
    const value = Math.min(max, Math.max(min, exposureEv));
    advanced.push({ exposureCompensation: value } as MediaTrackConstraintSet);
  }
  try {
    if (advanced.length) await track.applyConstraints({ advanced });
  } catch {
    // The reticle still marks the point when the sensor ignores the constraint.
  }
  try {
    await track.applyConstraints({
      advanced: [{ pointsOfInterest: [{ x, y }] } as MediaTrackConstraintSet],
    });
  } catch {
    // pointsOfInterest is not widely implemented.
  }
}
