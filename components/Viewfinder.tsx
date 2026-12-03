"use client";

import { useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { ASPECTS, type AspectId, type Facing, type SensorState, type ZoomLevel } from "@/lib/types";

type FocusPoint = { x: number; y: number };

type ViewfinderProps = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
  aspect: AspectId;
  sensor: SensorState;
  title: string;
  grid: boolean;
  zoom: ZoomLevel;
  facing: Facing;
  bypass: boolean;
  flash: boolean;
  focus: FocusPoint | null;
  exposure: number;
  overlay: boolean;
  overlayReason: string;
  webglError: string;
  onCycleAspect: () => void;
  onToggleGrid: () => void;
  onPickLut: () => void;
  onFlip: () => void;
  onZoom: (zoom: ZoomLevel) => void;
  onFocus: (point: FocusPoint) => void;
  onBypass: (value: boolean) => void;
  onExposure: (value: number) => void;
  onOsCamera: () => void;
  onAlbum: () => void;
  onSimulator: () => void;
};

const ZOOMS: ZoomLevel[] = [1, 1.5, 2];

export default function Viewfinder({
  canvasRef,
  videoRef,
  aspect,
  sensor,
  title,
  grid,
  zoom,
  facing,
  bypass,
  flash,
  focus,
  exposure,
  overlay,
  overlayReason,
  webglError,
  onCycleAspect,
  onToggleGrid,
  onPickLut,
  onFlip,
  onZoom,
  onFocus,
  onBypass,
  onExposure,
  onOsCamera,
  onAlbum,
  onSimulator,
}: ViewfinderProps) {
  const ratio = ASPECTS.find((item) => item.id === aspect) ?? ASPECTS[0];
  const badge = sensorBadge(sensor);
  const holdRef = useRef({ id: 0, active: false });

  function pointerDown(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (overlay || webglError) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = relativePoint(event);
    holdRef.current.active = false;
    window.clearTimeout(holdRef.current.id);
    holdRef.current.id = window.setTimeout(() => {
      holdRef.current.active = true;
      onBypass(true);
    }, 220);
    event.currentTarget.dataset.downX = String(point.x);
    event.currentTarget.dataset.downY = String(point.y);
  }

  function pointerUp(event: ReactPointerEvent<HTMLCanvasElement>) {
    window.clearTimeout(holdRef.current.id);
    if (holdRef.current.active) {
      holdRef.current.active = false;
      onBypass(false);
      return;
    }
    const x = Number(event.currentTarget.dataset.downX);
    const y = Number(event.currentTarget.dataset.downY);
    if (Number.isFinite(x) && Number.isFinite(y)) onFocus({ x, y });
  }

  function pointerCancel() {
    window.clearTimeout(holdRef.current.id);
    if (holdRef.current.active) {
      holdRef.current.active = false;
      onBypass(false);
    }
  }

  return (
    <div className="flex min-h-[220px] flex-1 items-center justify-center px-3 py-2 [container-type:size]">
      <div
        className="relative mx-auto overflow-hidden bg-black shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
        style={{
          aspectRatio: `${ratio.w} / ${ratio.h}`,
          width: `min(100cqw, calc(100cqh * ${ratio.w} / ${ratio.h}))`,
          height: `min(100cqh, calc(100cqw * ${ratio.h} / ${ratio.w}))`,
        }}
      >
        <video ref={videoRef} className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-0" playsInline muted autoPlay />
        <canvas
          ref={canvasRef}
          data-testid="viewfinder"
          className="h-full w-full touch-none"
          onPointerDown={pointerDown}
          onPointerUp={pointerUp}
          onPointerCancel={pointerCancel}
          onContextMenu={(event) => event.preventDefault()}
        />
        {grid && (
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/35" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/35" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white/35" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white/35" />
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-2">
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-black/55 px-2 py-1" data-sensor={sensor}>
            <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
            <span className="font-mono text-[10px] tracking-[0.16em] text-white">{badge.label}</span>
          </div>
          <div className="pointer-events-none hidden min-w-0 flex-1 truncate text-center font-mono text-[10px] tracking-[0.18em] text-white/80 sm:block">
            {title}
          </div>
          <div className="pointer-events-auto flex items-center gap-1">
            <HudButton label={`화면비 ${aspect}`} onClick={onCycleAspect}>
              {aspect}
            </HudButton>
            <HudButton label={grid ? "격자 끄기" : "격자 켜기"} pressed={grid} onClick={onToggleGrid}>
              격자
            </HudButton>
            <HudButton label="CUBE LUT 불러오기" onClick={onPickLut}>
              LUT
            </HudButton>
            <HudButton label={facing === "user" ? "후면 카메라" : "전면 카메라"} onClick={onFlip}>
              {facing === "user" ? "전면" : "후면"}
            </HudButton>
          </div>
        </div>
        <p className="pointer-events-none absolute bottom-12 left-3 font-mono text-[10px] tracking-[0.14em] text-white/55">
          길게 눌러 RAW SENSOR
        </p>
        <div className="pointer-events-auto absolute inset-x-0 bottom-3 flex justify-center">
          <div className="flex items-center gap-1 rounded-full bg-black/60 p-1">
            {ZOOMS.map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={zoom === level}
                onClick={() => onZoom(level)}
                className={`min-w-10 rounded-full px-2.5 py-1 font-mono text-[12px] ${
                  zoom === level ? "bg-[#DE1A1A] text-white" : "text-white/70"
                }`}
              >
                {level}x
              </button>
            ))}
          </div>
        </div>
        {focus && !bypass && (
          <div
            className="pointer-events-none absolute"
            style={{ left: `${focus.x * 100}%`, top: `${focus.y * 100}%` }}
          >
            <div className="reticle-pop absolute h-16 w-16 border border-[#DE1A1A] shadow-[0_0_0_1px_rgba(0,0,0,0.35)]" />
            <label className="pointer-events-auto absolute top-0 left-16 flex h-16 items-center">
              <span className="sr-only">노출</span>
              <input
                type="range"
                min={-2}
                max={2}
                step={0.05}
                value={exposure}
                aria-label="노출"
                onChange={(event) => onExposure(Number(event.target.value))}
                onPointerDown={(event) => event.stopPropagation()}
                className="kino-range w-20 -rotate-90"
              />
            </label>
          </div>
        )}
        {bypass && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="border border-white/50 bg-black/45 px-3 py-1 font-mono text-xs tracking-[0.28em] text-white">
              RAW SENSOR
            </span>
          </div>
        )}
        {flash && (
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <div className="shutter-blade-top absolute inset-x-0 top-0 h-1/2 bg-black" />
            <div className="shutter-blade-bottom absolute inset-x-0 bottom-0 h-1/2 bg-black" />
          </div>
        )}
        {sensor === "connecting" && !overlay && !webglError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 text-sm tracking-[0.14em] text-white/80">
            센서를 여는 중
          </div>
        )}
        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0A0A0A]/90 p-6 text-center text-sm text-white/80">
            {webglError}
          </div>
        )}
        {overlay && !webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0A0A0A]/88 p-4">
            <div className="w-full max-w-sm border border-white/10 bg-[#161616] p-4 text-center">
              <p className="text-sm font-medium text-white">카메라를 쓸 수 없습니다</p>
              <p className="mt-2 text-xs leading-5 text-white/60">{overlayReason}</p>
              <div className="mt-4 grid gap-2">
                <button type="button" onClick={onOsCamera} className="bg-[#DE1A1A] px-3 py-2 text-sm text-white">
                  OS 카메라로 촬영
                </button>
                <button type="button" onClick={onSimulator} className="border border-white/15 px-3 py-2 text-sm text-white">
                  가상 라이브 뷰파인더
                </button>
                <button type="button" onClick={onAlbum} className="border border-white/15 px-3 py-2 text-sm text-white">
                  앨범에서 가져오기
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function HudButton({
  children,
  label,
  pressed,
  onClick,
}: {
  children: string;
  label: string;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`rounded-full px-2 py-1 font-mono text-[10px] tracking-wide ${
        pressed ? "bg-white text-black" : "bg-black/55 text-white"
      }`}
    >
      {children}
    </button>
  );
}

function sensorBadge(sensor: SensorState) {
  if (sensor === "live") return { label: "LIVE", dot: "bg-[#DE1A1A] live-dot" };
  if (sensor === "sim") return { label: "SIM", dot: "bg-[#FF6A1A]" };
  if (sensor === "still") return { label: "STILL", dot: "bg-white" };
  if (sensor === "connecting") return { label: "연결 중", dot: "bg-white/40" };
  return { label: "대기", dot: "bg-white/30" };
}

function relativePoint(event: ReactPointerEvent<HTMLCanvasElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width))),
    y: Math.min(1, Math.max(0, (event.clientY - rect.top) / Math.max(1, rect.height))),
  };
}
