"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { InstallHint } from "@/components/PwaClient";
import ControlDeck from "@/components/ControlDeck";
import FilmRollModal from "@/components/FilmRollModal";
import ShutterBar from "@/components/ShutterBar";
import Viewfinder from "@/components/Viewfinder";
import { playShutter } from "@/lib/audio";
import { cameraErrorMessage, openCamera, pointCamera, stopStream } from "@/lib/camera";
import { dateFromStamp, formatStamp, grainClock, secondsNow, todayISO, uniqueFilmName } from "@/lib/dates";
import { isOffline, loadGis, OFFLINE_DRIVE_MESSAGE, requestDriveToken, uploadToDrive } from "@/lib/drive";
import { embedExif, readExifDate } from "@/lib/exif";
import { shareFrame } from "@/lib/files";
import { deleteStoredFrame, loadStoredFrames, saveStoredFrame } from "@/lib/roll-store";
import { FilmPipeline, type DrawParams, type PipelineSource } from "@/lib/gl/pipeline";
import { parseCube } from "@/lib/lut/parser";
import { DEFAULT_PRESET_ID, FILM_PRESETS, presetById } from "@/lib/lut/presets";
import { NEUTRAL_RECIPE, type RecipeKey } from "@/lib/recipe";
import type { SaveResolutionId } from "@/lib/resolution";
import { drawSimulator, syncSimulatorSize } from "@/lib/simulator";
import { loadSettings, saveSettings } from "@/lib/storage";
import {
  ASPECTS,
  type AspectId,
  type CustomLut,
  type Facing,
  type FilmFrame,
  type Lut3D,
  type Recipe,
  type SensorState,
  type SourceMode,
  type TabId,
  type ZoomLevel,
} from "@/lib/types";

type LiveState = {
  mode: SourceMode;
  aspect: AspectId;
  zoom: ZoomLevel;
  mirror: boolean;
  bypass: boolean;
  recipe: Recipe;
  lut: Lut3D;
  stampOn: boolean;
  stampText: string;
  stampSize: number;
  stillRevision: number;
};

const fallbackPreset = presetById(DEFAULT_PRESET_ID) ?? FILM_PRESETS[0];

const BOOT_FALLBACK = {
  recipe: fallbackPreset.recipe,
  aspect: "3:2" as AspectId,
  grid: false,
  zoom: 1 as ZoomLevel,
  stampOn: true,
  shortYear: false,
  stampSize: 100,
  activePreset: fallbackPreset.id,
  driveClientId: "",
  driveFolderId: "",
  driveAuto: false,
  saveResolution: "2mp" as SaveResolutionId,
};

function readBoot() {
  return loadSettings(BOOT_FALLBACK);
}

function bootSim() {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("sim") === "1";
}

function driveFailureMessage(error: unknown) {
  if (isOffline()) return OFFLINE_DRIVE_MESSAGE;
  if (error instanceof Error && error.message) return error.message;
  return "드라이브 업로드에 실패했습니다.";
}

export default function CameraApp() {
  const [mode, setMode] = useState<SourceMode>(() => (bootSim() ? "sim" : "idle"));
  const [sensor, setSensor] = useState<SensorState>(() => (bootSim() ? "sim" : "connecting"));
  const [facing, setFacing] = useState<Facing>("environment");
  const [mirror, setMirror] = useState(false);
  const [aspect, setAspect] = useState<AspectId>(() => readBoot().aspect);
  const [grid, setGrid] = useState(() => readBoot().grid);
  const [zoom, setZoom] = useState<ZoomLevel>(() => readBoot().zoom);
  const [tab, setTab] = useState<TabId>("film");
  const [lutId, setLutId] = useState(() => presetById(readBoot().activePreset)?.id ?? fallbackPreset.id);
  const [customLuts, setCustomLuts] = useState<CustomLut[]>([]);
  const [recipe, setRecipe] = useState<Recipe>(() => readBoot().recipe);
  const [stampOn, setStampOn] = useState(() => readBoot().stampOn);
  const [stampDate, setStampDate] = useState(todayISO);
  const [stampText, setStampText] = useState(() => formatStamp(todayISO(), readBoot().shortYear));
  const [shortYear, setShortYear] = useState(() => readBoot().shortYear);
  const [stampSize, setStampSize] = useState(() => readBoot().stampSize);
  const [stampClock, setStampClock] = useState<string | null>(null);
  const [bypass, setBypass] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [overlayReason, setOverlayReason] = useState("카메라를 열지 못했습니다.");
  const [webglError, setWebglError] = useState("");
  const [frames, setFrames] = useState<FilmFrame[]>([]);
  const [rollOpen, setRollOpen] = useState(false);
  const [flash, setFlash] = useState(false);
  const [focus, setFocus] = useState<{ x: number; y: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stillRevision, setStillRevision] = useState(0);
  const [driveClientId, setDriveClientId] = useState(() => readBoot().driveClientId);
  const [driveFolderId, setDriveFolderId] = useState(() => readBoot().driveFolderId);
  const [driveAuto, setDriveAuto] = useState(() => readBoot().driveAuto);
  const [saveResolution, setSaveResolution] = useState<SaveResolutionId>(() => readBoot().saveResolution);
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveError, setDriveError] = useState("");
  const [driveLink, setDriveLink] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const simRef = useRef<HTMLCanvasElement>(null);
  const stillRef = useRef<HTMLCanvasElement>(null);
  const pipelineRef = useRef<FilmPipeline | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraToken = useRef(0);
  const framesRef = useRef<FilmFrame[]>([]);
  const noticeTimer = useRef(0);
  const focusTimer = useRef(0);
  const tokenRef = useRef<{ token: string; clientId: string } | null>(null);
  const cubeRef = useRef<HTMLInputElement>(null);
  const osRef = useRef<HTMLInputElement>(null);
  const albumRef = useRef<HTMLInputElement>(null);

  const activeCustom = customLuts.find((item) => item.id === lutId) ?? null;
  const activePreset = presetById(lutId);
  const activeLut = activeCustom?.lut ?? activePreset?.lut ?? fallbackPreset.lut;
  const activeTitle = activeCustom?.lut.title ?? activePreset?.title ?? fallbackPreset.title;
  const recipeDefaults = activePreset?.recipe ?? NEUTRAL_RECIPE;

  const live = useRef<LiveState>({
    mode: "idle",
    aspect: "3:2",
    zoom: 1,
    mirror: false,
    bypass: false,
    recipe: fallbackPreset.recipe,
    lut: fallbackPreset.lut,
    stampOn: true,
    stampText: "",
    stampSize: 100,
    stillRevision: 0,
  });

  const startLive = useCallback(async (nextFacing: Facing) => {
    const token = ++cameraToken.current;
    stopStream(streamRef.current);
    streamRef.current = null;
    setSensor("connecting");
    setOverlay(false);
    setWebglError("");
    try {
      const stream = await openCamera(nextFacing);
      if (token !== cameraToken.current) {
        stopStream(stream);
        return;
      }
      const video = videoRef.current;
      if (!video) throw new Error("비디오 요소가 없습니다.");
      video.srcObject = stream;
      streamRef.current = stream;
      await video.play();
      if (token !== cameraToken.current) return;
      setFacing(nextFacing);
      setMirror(nextFacing === "user");
      setMode("live");
      setSensor("live");
      setOverlay(false);
    } catch (error) {
      if (token !== cameraToken.current) return;
      streamRef.current = null;
      setMirror(false);
      setMode("idle");
      setSensor("idle");
      setOverlayReason(cameraErrorMessage(error));
      setOverlay(true);
    }
  }, []);

  useEffect(() => {
    live.current = {
      mode,
      aspect,
      zoom,
      mirror,
      bypass,
      recipe,
      lut: activeLut,
      stampOn,
      stampText,
      stampSize,
      stillRevision,
    };
  }, [mode, aspect, zoom, mirror, bypass, recipe, activeLut, stampOn, stampText, stampSize, stillRevision]);

  useEffect(() => {
    framesRef.current = frames;
  }, [frames]);

  function notify(message: string) {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3400);
  }

  function ensureCanvas(ref: { current: HTMLCanvasElement | null }) {
    if (!ref.current) ref.current = document.createElement("canvas");
    return ref.current;
  }

  function sourceFrom(state: LiveState): PipelineSource | null {
    if (state.mode === "live") {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth < 2) return null;
      return {
        element: video,
        width: video.videoWidth,
        height: video.videoHeight,
        dynamic: true,
        revision: 0,
      };
    }
    if (state.mode === "sim") {
      const sim = simRef.current;
      if (!sim || sim.width < 2) return null;
      return { element: sim, width: sim.width, height: sim.height, dynamic: true, revision: 0 };
    }
    if (state.mode === "still") {
      const still = stillRef.current;
      if (!still || still.width < 2) return null;
      return {
        element: still,
        width: still.width,
        height: still.height,
        dynamic: false,
        revision: state.stillRevision,
      };
    }
    return null;
  }

  function drawParams(state: LiveState, time: number): DrawParams {
    return {
      source: sourceFrom(state),
      aspect: state.aspect,
      zoom: state.zoom,
      mirror: state.mirror && state.mode === "live",
      bypass: state.bypass,
      recipe: state.recipe,
      lut: state.lut,
      stampOn: state.stampOn,
      stampText: state.stampText,
      stampSize: state.stampSize,
      time,
      saveResolution,
    };
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let pipeline: FilmPipeline;
    try {
      pipeline = new FilmPipeline(canvas);
    } catch (error) {
      const message = error instanceof Error ? error.message : "WebGL2를 시작하지 못했습니다.";
      queueMicrotask(() => setWebglError(message));
      return;
    }
    pipelineRef.current = pipeline;
    let raf = 0;
    let stopped = false;
    const loop = (now: number) => {
      if (stopped) return;
      const state = live.current;
      if (state.mode === "sim") {
        const sim = ensureCanvas(simRef);
        syncSimulatorSize(sim, state.aspect);
        const ctx = sim.getContext("2d", { alpha: false });
        if (ctx) drawSimulator(ctx, now / 1000);
      }
      try {
        pipeline.draw(drawParams(live.current, grainClock()));
      } catch (error) {
        stopped = true;
        setWebglError(error instanceof Error ? error.message : "프레임을 그리지 못했습니다.");
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      pipeline.dispose();
      pipelineRef.current = null;
    };
    // The loop reads refs. Restarting it would drop the GL context.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const boot = window.setTimeout(() => {
      if (!bootSim()) void startLive("environment");
    }, 0);
    return () => {
      window.clearTimeout(boot);
      cameraToken.current += 1;
      stopStream(streamRef.current);
      streamRef.current = null;
      window.clearTimeout(noticeTimer.current);
      window.clearTimeout(focusTimer.current);
      framesRef.current.forEach((frame) => URL.revokeObjectURL(frame.url));
    };
  }, [startLive]);

  useEffect(() => {
    saveSettings({
      recipe,
      aspect,
      grid,
      zoom,
      stampOn,
      shortYear,
      stampSize,
      activePreset: activePreset?.id ?? DEFAULT_PRESET_ID,
      driveClientId,
      driveFolderId,
      driveAuto,
      saveResolution,
    });
  }, [recipe, aspect, grid, zoom, stampOn, shortYear, stampSize, activePreset?.id, driveClientId, driveFolderId, driveAuto, saveResolution]);

  useEffect(() => {
    if (!driveClientId.trim() || isOffline()) return;
    void loadGis().catch(() => undefined);
  }, [driveClientId]);

  useEffect(() => {
    let cancel = false;
    void loadStoredFrames()
      .then((stored) => {
        if (cancel) {
          stored.forEach((frame) => URL.revokeObjectURL(frame.url));
          return;
        }
        const seen = new Set(framesRef.current.map((frame) => frame.id));
        const merged = [...framesRef.current];
        for (const frame of stored) {
          if (!seen.has(frame.id)) merged.push(frame);
        }
        merged.sort((a, b) => b.takenAt - a.takenAt);
        framesRef.current = merged;
        setFrames(merged);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  function cycleAspect() {
    const index = ASPECTS.findIndex((item) => item.id === aspect);
    setAspect(ASPECTS[(index + 1) % ASPECTS.length].id);
  }

  function showFocus(point: { x: number; y: number }) {
    setFocus(point);
    window.clearTimeout(focusTimer.current);
    focusTimer.current = window.setTimeout(() => setFocus(null), 4200);
    const track = streamRef.current?.getVideoTracks()[0];
    const x = mirror ? 1 - point.x : point.x;
    void pointCamera(track, x, point.y, recipe.exposure);
  }

  function changeExposure(value: number) {
    setRecipe((current) => ({ ...current, exposure: value }));
    window.clearTimeout(focusTimer.current);
    focusTimer.current = window.setTimeout(() => setFocus(null), 4200);
  }

  async function ensureToken(prompt: "" | "consent") {
    const clientId = driveClientId.trim();
    if (!clientId) throw new Error("OAuth 클라이언트 ID를 입력하세요.");
    if (tokenRef.current?.clientId === clientId && prompt !== "consent") return tokenRef.current.token;
    const token = await requestDriveToken(clientId, prompt === "consent" || !tokenRef.current ? "consent" : "");
    tokenRef.current = { token, clientId };
    setDriveConnected(true);
    return token;
  }

  function enterSim() {
    cameraToken.current += 1;
    stopStream(streamRef.current);
    streamRef.current = null;
    setMirror(false);
    setMode("sim");
    setSensor("sim");
    setOverlay(false);
  }

  async function importStill(file: File, announceMissing: boolean) {
    let found = false;
    try {
      const exif = await readExifDate(file);
      if (exif) {
        found = true;
        setStampDate(exif.iso);
        setStampClock(exif.time);
        setStampText(formatStamp(exif.iso, shortYear));
        notify(`EXIF 날짜 ${formatStamp(exif.iso, false)} 를 스탬프에 넣었습니다.`);
      }
    } catch {
      found = false;
    }
    if (!found && announceMissing) {
      notify("EXIF 날짜가 없어 현재 스탬프 날짜를 유지합니다.");
    }
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(2, Math.round(bitmap.width * scale));
      const height = Math.max(2, Math.round(bitmap.height * scale));
      const still = ensureCanvas(stillRef);
      still.width = width;
      still.height = height;
      const ctx = still.getContext("2d");
      if (!ctx) throw new Error("이미지를 그리지 못했습니다.");
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
    } catch {
      notify("이 이미지는 브라우저에서 열 수 없습니다.");
      return;
    }
    cameraToken.current += 1;
    stopStream(streamRef.current);
    streamRef.current = null;
    const revision = stillRevision + 1;
    live.current.mode = "still";
    live.current.stillRevision = revision;
    live.current.mirror = false;
    setStillRevision(revision);
    setMirror(false);
    setMode("still");
    setSensor("still");
    setOverlay(false);
  }

  async function onFiles(list: FileList | null, announceMissing: boolean) {
    const file = list?.[0];
    if (file) await importStill(file, announceMissing);
  }

  async function onCubes(list: FileList | null) {
    if (!list?.length) return;
    const loaded: CustomLut[] = [];
    const errors: string[] = [];
    for (const file of Array.from(list)) {
      try {
        const lut = parseCube(await file.text(), file.name.replace(/\.cube$/i, ""));
        loaded.push({ id: crypto.randomUUID(), fileName: file.name, lut });
      } catch (error) {
        errors.push(`${file.name}: ${error instanceof Error ? error.message : "읽지 못했습니다"}`);
      }
    }
    if (loaded.length) {
      setCustomLuts((current) => [...loaded, ...current].slice(0, 20));
      setLutId(loaded[loaded.length - 1].id);
    }
    if (loaded.length && errors.length) notify(`${loaded.length}개 적용. ${errors[0]}`);
    else if (loaded.length) notify(`LUT ${loaded.length}개를 불러왔습니다.`);
    else if (errors.length) notify(errors[0]);
  }

  function shoot() {
    const pipeline = pipelineRef.current;
    if (!pipeline || webglError || mode === "idle") {
      notify("먼저 뷰파인더를 켜세요.");
      return;
    }
    if (mode === "live" && (!videoRef.current || videoRef.current.readyState < 2)) {
      notify("센서가 아직 준비되지 않았습니다.");
      return;
    }
    playShutter();
    setFlash(true);
    window.setTimeout(() => setFlash(false), 200);
    if (mode === "sim") {
      const sim = ensureCanvas(simRef);
      syncSimulatorSize(sim, aspect, pipeline.maxEdge());
      const ctx = sim.getContext("2d", { alpha: false });
      if (ctx) drawSimulator(ctx, secondsNow());
    }
    let shot: { dataUrl: string; width: number; height: number } | null = null;
    try {
      shot = pipeline.capture(drawParams(live.current, grainClock()));
    } catch {
      notify("프레임을 현상하지 못했습니다.");
      return;
    }
    const when = dateFromStamp(stampDate, stampClock);
    const folder = driveFolderId;
    const shouldUpload = driveAuto && driveClientId.trim().length > 0;
    if (shouldUpload && isOffline()) {
      notify(OFFLINE_DRIVE_MESSAGE);
      setDriveError(OFFLINE_DRIVE_MESSAGE);
    }
    const tokenTask = shouldUpload && !isOffline() ? ensureToken("") : null;
    void finishShot(shot.dataUrl, when, folder, tokenTask, shot.width, shot.height);
  }

  async function finishShot(
    dataUrl: string,
    when: Date,
    folder: string,
    tokenTask: Promise<string> | null,
    width: number,
    height: number,
  ) {
    const blob = await embedExif(dataUrl, when, { width, height });
    const takenAt = Date.now();
    const name = uniqueFilmName(
      new Date(takenAt),
      framesRef.current.map((frame) => frame.name),
    );
    const frame: FilmFrame = {
      id: crypto.randomUUID(),
      name,
      url: URL.createObjectURL(blob),
      blob,
      takenAt,
    };
    framesRef.current = [frame, ...framesRef.current];
    setFrames(framesRef.current);
    void saveStoredFrame(frame).catch(() => undefined);
    if (!tokenTask) return;
    try {
      const token = await tokenTask;
      const uploaded = await uploadToDrive(token, blob, name, folder);
      setDriveLink(uploaded.webViewLink);
      setDriveError("");
      notify("드라이브에 올렸습니다.");
    } catch (error) {
      const message = driveFailureMessage(error);
      if (message.includes("인증")) {
        tokenRef.current = null;
        setDriveConnected(false);
      }
      setDriveError(message);
      notify(message === OFFLINE_DRIVE_MESSAGE ? message : "촬영은 필름 롤에 넣었습니다. 드라이브 업로드는 실패했습니다.");
    }
  }

  async function connectDrive() {
    if (isOffline()) {
      setDriveError(OFFLINE_DRIVE_MESSAGE);
      notify(OFFLINE_DRIVE_MESSAGE);
      return;
    }
    setDriveBusy(true);
    setDriveError("");
    try {
      await ensureToken("consent");
      notify("드라이브에 연결했습니다.");
    } catch (error) {
      setDriveError(driveFailureMessage(error));
    } finally {
      setDriveBusy(false);
    }
  }

  async function uploadLatest() {
    const frame = frames[0];
    if (!frame) {
      notify("먼저 셔터로 현상하세요.");
      return;
    }
    if (isOffline()) {
      setDriveError(OFFLINE_DRIVE_MESSAGE);
      notify(OFFLINE_DRIVE_MESSAGE);
      return;
    }
    setDriveBusy(true);
    setDriveError("");
    try {
      const token = await ensureToken("");
      const uploaded = await uploadToDrive(token, frame.blob, frame.name, driveFolderId);
      setDriveLink(uploaded.webViewLink);
      notify("드라이브에 올렸습니다.");
    } catch (error) {
      const message = driveFailureMessage(error);
      if (message.includes("인증")) {
        tokenRef.current = null;
        setDriveConnected(false);
      }
      setDriveError(message);
      if (message === OFFLINE_DRIVE_MESSAGE) notify(message);
    } finally {
      setDriveBusy(false);
    }
  }

  function deleteFrame(id: string) {
    const frame = framesRef.current.find((item) => item.id === id);
    if (frame) URL.revokeObjectURL(frame.url);
    const next = framesRef.current.filter((item) => item.id !== id);
    framesRef.current = next;
    setFrames(next);
    void deleteStoredFrame(id).catch(() => undefined);
  }

  const canShoot = !webglError && (mode === "live" || mode === "sim" || mode === "still");

  return (
    <div className="flex h-dvh flex-col bg-[#0A0A0A] text-[#f4f1ea] select-none">
      <header className="flex items-center justify-between px-4 pt-[max(10px,env(safe-area-inset-top))] pb-1">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-[#DE1A1A] shadow-[0_0_12px_#DE1A1A]" />
          <div>
            <h1 className="text-[15px] leading-none font-semibold tracking-[0.22em]">KINO LUX</h1>
            <p className="mt-1 text-[10px] tracking-[0.28em] text-white/45">CAM · 35mm</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <InstallHint />
          <p className="text-right font-mono text-[10px] tracking-[0.16em] text-[#FF6A1A]">{activeTitle}</p>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <Viewfinder
          canvasRef={canvasRef}
          videoRef={videoRef}
          aspect={aspect}
          sensor={sensor}
          title={activeTitle}
          grid={grid}
          zoom={zoom}
          facing={facing}
          bypass={bypass}
          flash={flash}
          focus={focus}
          exposure={recipe.exposure}
          overlay={overlay}
          overlayReason={overlayReason}
          webglError={webglError}
          onCycleAspect={cycleAspect}
          onToggleGrid={() => setGrid((value) => !value)}
          onPickLut={() => cubeRef.current?.click()}
          onFlip={() => void startLive(facing === "user" ? "environment" : "user")}
          onZoom={setZoom}
          onFocus={showFocus}
          onBypass={(value) => {
            live.current.bypass = value;
            setBypass(value);
          }}
          onExposure={changeExposure}
          onOsCamera={() => osRef.current?.click()}
          onAlbum={() => albumRef.current?.click()}
          onSimulator={enterSim}
        />
        <ControlDeck
          tab={tab}
          onTab={setTab}
          lutId={lutId}
          customLuts={customLuts}
          recipe={recipe}
          defaults={recipeDefaults}
          onSelectPreset={(id) => {
            const preset = presetById(id);
            if (!preset) return;
            setLutId(id);
            setRecipe(preset.recipe);
          }}
          onSelectCustom={setLutId}
          onRecipe={(key, value) => setRecipe((current) => ({ ...current, [key]: value }))}
          onReset={(key: RecipeKey) => setRecipe((current) => ({ ...current, [key]: recipeDefaults[key] }))}
          stampOn={stampOn}
          stampDate={stampDate}
          stampText={stampText}
          shortYear={shortYear}
          stampSize={stampSize}
          onStampOn={setStampOn}
          onStampDate={(iso) => {
            if (!iso) return;
            setStampDate(iso);
            setStampClock(null);
            setStampText(formatStamp(iso, shortYear));
          }}
          onStampText={setStampText}
          onShortYear={(value) => {
            setShortYear(value);
            setStampText(formatStamp(stampDate, value));
          }}
          onStampSize={setStampSize}
          driveClientId={driveClientId}
          driveFolderId={driveFolderId}
          driveAuto={driveAuto}
          driveConnected={driveConnected}
          driveBusy={driveBusy}
          driveError={driveError}
          driveLink={driveLink}
          canUpload={frames.length > 0}
          onClientId={(value) => {
            if (value.trim() !== driveClientId.trim()) {
              tokenRef.current = null;
              setDriveConnected(false);
            }
            setDriveClientId(value);
          }}
          onFolderId={setDriveFolderId}
          onAuto={setDriveAuto}
          onConnect={() => void connectDrive()}
          onUpload={() => void uploadLatest()}
          aspect={aspect}
          saveResolution={saveResolution}
          onSaveResolution={setSaveResolution}
        />
      </div>
      <ShutterBar
        count={frames.length}
        thumbUrl={frames[0]?.url ?? null}
        disabled={!canShoot}
        onOpenRoll={() => setRollOpen(true)}
        onShutter={shoot}
        onOsCamera={() => osRef.current?.click()}
        onAlbum={() => albumRef.current?.click()}
      />
      {rollOpen && (
        <FilmRollModal
          frames={frames}
          onClose={() => setRollOpen(false)}
          onShare={(frame) => void shareFrame(frame)}
          onDelete={deleteFrame}
        />
      )}
      {notice && (
        <div
          role="status"
          className="pointer-events-none absolute top-[max(64px,env(safe-area-inset-top))] left-1/2 z-40 max-w-[90vw] -translate-x-1/2 bg-black/80 px-3 py-2 text-center text-xs text-white"
        >
          {notice}
        </div>
      )}
      <input
        ref={cubeRef}
        data-testid="cube-input"
        className="hidden"
        type="file"
        accept=".cube,text/plain"
        multiple
        onChange={(event) => {
          void onCubes(event.target.files);
          event.target.value = "";
        }}
      />
      <input
        ref={osRef}
        data-testid="os-camera"
        className="hidden"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(event) => {
          void onFiles(event.target.files, false);
          event.target.value = "";
        }}
      />
      <input
        ref={albumRef}
        data-testid="album-input"
        className="hidden"
        type="file"
        accept="image/*"
        onChange={(event) => {
          void onFiles(event.target.files, true);
          event.target.value = "";
        }}
      />
    </div>
  );
}
