"use client";

import { useEffect, useState } from "react";
import { baseLabel, filterSwatch } from "@/lib/filters";
import { RECIPE_FIELDS, type RecipeKey } from "@/lib/recipe";
import { FILM_PRESETS } from "@/lib/lut/presets";
import { outputSize, SAVE_RESOLUTIONS, savePreset, type SaveResolutionId } from "@/lib/resolution";
import {
  aspectRatio,
  type AspectId,
  type CustomFilter,
  type CustomLut,
  type Recipe,
  type TabId,
} from "@/lib/types";

type ControlDeckProps = {
  tab: TabId;
  onTab: (tab: TabId) => void;
  lutId: string;
  filterId: string;
  customLuts: CustomLut[];
  filters: CustomFilter[];
  recipe: Recipe;
  defaults: Recipe;
  onSelectPreset: (id: string) => void;
  onSelectCustom: (id: string) => void;
  onSelectFilter: (id: string) => void;
  onCreateFilter: () => void;
  onEditFilter: (id: string) => void;
  onDuplicateFilter: (id: string) => void;
  onDeleteFilter: (id: string) => void;
  onImportFilter: () => void;
  onRecipe: (key: RecipeKey, value: number) => void;
  onReset: (key: RecipeKey) => void;
  stampOn: boolean;
  stampDate: string;
  stampText: string;
  shortYear: boolean;
  stampSize: number;
  onStampOn: (value: boolean) => void;
  onStampDate: (value: string) => void;
  onStampText: (value: string) => void;
  onShortYear: (value: boolean) => void;
  onStampSize: (value: number) => void;
  driveClientId: string;
  driveFolderId: string;
  driveAuto: boolean;
  driveConnected: boolean;
  driveBusy: boolean;
  driveError: string;
  driveLink: string;
  canUpload: boolean;
  onClientId: (value: string) => void;
  onFolderId: (value: string) => void;
  onAuto: (value: boolean) => void;
  onConnect: () => void;
  onUpload: () => void;
  aspect: AspectId;
  saveResolution: SaveResolutionId;
  onSaveResolution: (id: SaveResolutionId) => void;
};

const TABS: { id: TabId; label: string }[] = [
  { id: "film", label: "필름" },
  { id: "recipe", label: "레시피" },
  { id: "date", label: "날짜" },
  { id: "drive", label: "드라이브" },
];

export default function ControlDeck(props: ControlDeckProps) {
  return (
    <section className="flex h-[min(34dvh,340px)] min-h-[180px] flex-col border-t border-white/10 bg-[#161616] lg:h-auto lg:w-[360px] lg:border-t-0 lg:border-l">
      <div role="tablist" aria-label="카메라 설정" className="grid grid-cols-4">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={props.tab === tab.id}
            onClick={() => props.onTab(tab.id)}
            className={`border-b-2 px-2 py-2 text-[13px] ${
              props.tab === tab.id
                ? "border-[#DE1A1A] text-white"
                : "border-transparent text-white/45"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {props.tab === "film" && <FilmTab {...props} />}
        {props.tab === "recipe" && <RecipeTab {...props} />}
        {props.tab === "date" && <DateTab {...props} />}
        {props.tab === "drive" && <DriveTab {...props} />}
      </div>
    </section>
  );
}

function FilmTab({
  lutId,
  filterId,
  customLuts,
  filters,
  recipe,
  defaults,
  onSelectPreset,
  onSelectCustom,
  onSelectFilter,
  onCreateFilter,
  onEditFilter,
  onDuplicateFilter,
  onDeleteFilter,
  onImportFilter,
  onRecipe,
  onReset,
}: ControlDeckProps) {
  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-5 text-white/50">
        내장 필름, 직접 만든 필터, 불러온 .cube. 필터는 이 기기에 남고 촬영본에도 같게 적용됩니다.
      </p>
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <h3 className="text-[11px] tracking-[0.14em] text-white/50">내 필터</h3>
          <div className="flex gap-1">
            <button
              type="button"
              data-testid="import-filter"
              onClick={onImportFilter}
              className="border border-white/15 px-2 py-1 text-[11px] text-white/80"
            >
              가져오기
            </button>
            <button
              type="button"
              data-testid="new-filter"
              onClick={onCreateFilter}
              className="bg-[#DE1A1A] px-2 py-1 text-[11px] text-white"
            >
              새 필터
            </button>
          </div>
        </div>
        {filters.length === 0 ? (
          <p className="border border-dashed border-white/15 px-3 py-3 text-xs text-white/40">
            저장한 필터가 없습니다.
          </p>
        ) : (
          <div className="grid gap-1.5">
            {filters.map((filter) => {
              const pressed = filterId === filter.id;
              return (
                <div
                  key={filter.id}
                  className={`border ${pressed ? "border-[#DE1A1A] bg-black/40" : "border-white/10"}`}
                >
                  <button
                    type="button"
                    data-testid="saved-filter"
                    data-name={filter.name}
                    aria-pressed={pressed}
                    onClick={() => onSelectFilter(filter.id)}
                    className="flex w-full items-center gap-3 px-2 py-2 text-left"
                  >
                    <span className="h-8 w-2 shrink-0" style={{ background: filterSwatch(filter.grade) }} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-white">{filter.name}</span>
                      <span className="block truncate text-[11px] text-white/45">{baseLabel(filter.base)}</span>
                    </span>
                  </button>
                  <div className="flex gap-1 px-2 pb-2">
                    <RowAction label="편집" name={filter.name} onClick={() => onEditFilter(filter.id)} />
                    <RowAction label="복제" name={filter.name} onClick={() => onDuplicateFilter(filter.id)} />
                    <RowAction label="삭제" name={filter.name} onClick={() => onDeleteFilter(filter.id)} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="grid gap-1.5">
        {FILM_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={!filterId && lutId === preset.id}
            onClick={() => onSelectPreset(preset.id)}
            className={`flex items-center gap-3 border px-2 py-2 text-left ${
              !filterId && lutId === preset.id ? "border-[#DE1A1A] bg-black/40" : "border-white/10"
            }`}
          >
            <span className="h-8 w-2 shrink-0" style={{ background: preset.swatch }} />
            <span className="min-w-0">
              <span className="block text-sm text-white">{preset.title}</span>
              <span className="block truncate text-[11px] text-white/45">{preset.blurb}</span>
            </span>
          </button>
        ))}
      </div>
      <div>
        <h3 className="mb-1.5 text-[11px] tracking-[0.14em] text-white/50">내 LUT</h3>
        {customLuts.length === 0 ? (
          <p className="border border-dashed border-white/15 px-3 py-3 text-xs text-white/40">
            아직 불러온 LUT가 없습니다.
          </p>
        ) : (
          <div className="grid gap-1.5">
            {customLuts.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={!filterId && lutId === item.id}
                onClick={() => onSelectCustom(item.id)}
                className={`border px-2 py-2 text-left ${
                  !filterId && lutId === item.id ? "border-[#DE1A1A]" : "border-white/10"
                }`}
              >
                <span className="block text-sm text-white">{item.lut.title}</span>
                <span className="block text-[11px] text-white/40">
                  {item.fileName} · {item.lut.size}³
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <SliderRow
        label="LUT 강도"
        min={0}
        max={100}
        step={1}
        value={recipe.lutStrength}
        display={`${Math.round(recipe.lutStrength)}`}
        onChange={(value) => onRecipe("lutStrength", value)}
        onReset={() => onReset("lutStrength")}
        resetValue={defaults.lutStrength}
      />
    </div>
  );
}

function RecipeTab({
  recipe,
  onRecipe,
  onReset,
  defaults,
  aspect,
  saveResolution,
  onSaveResolution,
}: ControlDeckProps) {
  const preset = savePreset(saveResolution);
  const pixels = outputSize(aspectRatio(aspect), preset, preset.longEdge, 4096);
  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-5 text-white/45">
        이 값은 뷰파인더에 바로 적용됩니다. 이름으로 남기려면 필름 탭에서 새 필터를 여세요.
      </p>
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <span className="text-[12px] text-white/85">화소</span>
          <span className="font-mono text-[11px] text-[#FF6A1A]">
            {preset.id === "full" ? `최대 ${pixels.width}×${pixels.height}` : `${pixels.width}×${pixels.height}`}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {SAVE_RESOLUTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={saveResolution === item.id}
              onClick={() => onSaveResolution(item.id)}
              className={`border px-2 py-1.5 text-left ${
                saveResolution === item.id ? "border-[#DE1A1A] bg-black/40" : "border-white/10"
              }`}
            >
              <span className="block text-[12px] text-white">{item.label}</span>
              <span className="block font-mono text-[10px] text-white/40">{item.detail}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] leading-5 text-white/40">
          낮은 화소는 2000년대 콤팩트 디카처럼 저장됩니다. Full은 지금과 같은 최대 크기입니다.
        </p>
      </div>
      <p className="text-[11px] text-white/45">슬라이더를 더블클릭하면 그 값만 필름 기본으로 돌아갑니다.</p>
      {RECIPE_FIELDS.map((field) => (
        <SliderRow
          key={field.key}
          label={field.label}
          min={field.min}
          max={field.max}
          step={field.step}
          value={recipe[field.key]}
          display={field.format(recipe[field.key])}
          onChange={(value) => onRecipe(field.key, value)}
          onReset={() => onReset(field.key)}
          resetValue={defaults[field.key]}
        />
      ))}
    </div>
  );
}

function DateTab({
  stampOn,
  stampDate,
  stampText,
  shortYear,
  stampSize,
  onStampOn,
  onStampDate,
  onStampText,
  onShortYear,
  onStampSize,
}: ControlDeckProps) {
  return (
    <div className="space-y-3">
      <label className="flex items-center justify-between text-sm">
        <span>날짜 스탬프</span>
        <input
          type="checkbox"
          checked={stampOn}
          onChange={(event) => onStampOn(event.target.checked)}
          className="h-5 w-5 accent-[#DE1A1A]"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-[11px] text-white/50">날짜</span>
        <input
          type="date"
          value={stampDate}
          onChange={(event) => onStampDate(event.target.value)}
          className="w-full border border-white/15 bg-black px-2 py-2 text-base text-white"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-[11px] text-white/50">스탬프 문자</span>
        <input
          type="text"
          value={stampText}
          maxLength={32}
          onChange={(event) => onStampText(event.target.value)}
          className="w-full border border-white/15 bg-black px-2 py-2 font-mono text-base text-[#FF6A1A]"
        />
      </label>
      <label className="flex items-center justify-between text-sm">
        <span>짧은 연도 (&apos;26)</span>
        <input
          type="checkbox"
          checked={shortYear}
          onChange={(event) => onShortYear(event.target.checked)}
          className="h-5 w-5 accent-[#DE1A1A]"
        />
      </label>
      <SliderRow
        label="크기"
        min={60}
        max={160}
        step={1}
        value={stampSize}
        display={`${Math.round(stampSize)}%`}
        onChange={onStampSize}
        onReset={() => onStampSize(100)}
        resetValue={100}
      />
      <p className="text-[11px] leading-5 text-white/40">
        미리보기와 4096px 현상은 같은 위치, 같은 비율로 찍힙니다. 전면 카메라를 좌우로 뒤집어도 스탬프는 뒤집히지 않습니다.
      </p>
    </div>
  );
}

function useOffline() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(navigator.onLine === false);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return offline;
}

function DriveTab({
  driveClientId,
  driveFolderId,
  driveAuto,
  driveConnected,
  driveBusy,
  driveError,
  driveLink,
  canUpload,
  onClientId,
  onFolderId,
  onAuto,
  onConnect,
  onUpload,
}: ControlDeckProps) {
  const offline = useOffline();
  return (
    <div className="space-y-3">
      {offline && (
        <p className="border border-[#FF6A1A]/40 bg-black px-3 py-2 text-xs leading-5 text-[#FF6A1A]">
          오프라인에서는 Drive 업로드를 사용할 수 없어요
        </p>
      )}
      <p className="text-[11px] leading-5 text-white/50">
        Google Cloud에서 웹 애플리케이션 OAuth 클라이언트를 만들고, 이 주소와 배포 주소를 승인된 JavaScript
        원본에 넣으세요. 권한은 drive.file 만 요청합니다. ID는 이 브라우저에만 저장됩니다.
      </p>
      <label className="block text-sm">
        <span className="mb-1 block text-[11px] text-white/50">OAuth 클라이언트 ID</span>
        <input
          type="text"
          value={driveClientId}
          autoComplete="off"
          spellCheck={false}
          placeholder="….apps.googleusercontent.com"
          onChange={(event) => onClientId(event.target.value)}
          className="w-full border border-white/15 bg-black px-2 py-2 text-base text-white"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-[11px] text-white/50">폴더 ID (선택)</span>
        <input
          type="text"
          value={driveFolderId}
          autoComplete="off"
          spellCheck={false}
          placeholder="비우면 내 드라이브"
          onChange={(event) => onFolderId(event.target.value)}
          className="w-full border border-white/15 bg-black px-2 py-2 text-base text-white"
        />
      </label>
      <label className="flex items-center justify-between text-sm">
        <span>촬영하면 자동으로 업로드</span>
        <input
          type="checkbox"
          checked={driveAuto}
          onChange={(event) => onAuto(event.target.checked)}
          className="h-5 w-5 accent-[#DE1A1A]"
        />
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onConnect}
          disabled={!driveClientId.trim() || driveBusy}
          className="flex-1 border border-white/15 px-3 py-2 text-sm text-white disabled:opacity-40"
        >
          {driveConnected ? "다시 연결" : "Google 연결"}
        </button>
        <button
          type="button"
          onClick={onUpload}
          disabled={!canUpload || driveBusy || !driveClientId.trim()}
          className="flex-1 bg-[#DE1A1A] px-3 py-2 text-sm text-white disabled:opacity-40"
        >
          {driveBusy ? "업로드 중" : "최근 프레임 업로드"}
        </button>
      </div>
      {driveError && <p className="text-xs leading-5 text-[#FF6A1A]">{driveError}</p>}
      {driveLink && (
        <a href={driveLink} target="_blank" rel="noreferrer" className="inline-block text-sm text-[#FF6A1A]">
          드라이브에서 보기 ↗
        </a>
      )}
    </div>
  );
}

function RowAction({ label, name, onClick }: { label: string; name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={`${name} ${label}`}
      onClick={onClick}
      className="border border-white/10 px-2 py-1 text-[11px] text-white/75"
    >
      {label}
    </button>
  );
}

function SliderRow({
  label,
  min,
  max,
  step,
  value,
  display,
  onChange,
  onReset,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  display: string;
  onChange: (value: number) => void;
  onReset: () => void;
  resetValue: number;
}) {
  return (
    <label className="block" onDoubleClick={onReset}>
      <span className="mb-1 flex items-baseline justify-between gap-3 text-[12px]">
        <span className="text-white/85">{label}</span>
        <span className="font-mono text-[11px] text-[#FF6A1A]">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(event) => onChange(Number(event.target.value))}
        onDoubleClick={(event) => {
          event.stopPropagation();
          onReset();
        }}
        className="kino-range w-full"
      />
    </label>
  );
}
