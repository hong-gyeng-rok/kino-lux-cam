"use client";

import { FILM_PRESETS } from "@/lib/lut/presets";
import { FILTER_EDITOR_FIELDS, NEUTRAL_RECIPE, type EditorField } from "@/lib/recipe";
import type { CustomLut, FilterBase, Recipe } from "@/lib/types";

type FilterEditorProps = {
  mode: "create" | "edit";
  name: string;
  base: FilterBase;
  recipe: Recipe;
  customLuts: CustomLut[];
  onName: (value: string) => void;
  onBase: (base: FilterBase) => void;
  onRecipe: (key: keyof Recipe, value: number) => void;
  onSave: () => void;
  onClose: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onExport: () => void;
  onImport: () => void;
};

const GROUPS = ["톤", "색", "질감"] as const;

export default function FilterEditor(props: FilterEditorProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="필터 편집"
      data-testid="filter-editor"
      className="fixed inset-x-0 bottom-0 z-30 flex h-[min(56dvh,520px)] flex-col border-t border-white/15 bg-[#161616] shadow-[0_-16px_40px_rgba(0,0,0,0.55)]"
    >
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">필터 이름</span>
          <input
            data-testid="filter-name"
            value={props.name}
            maxLength={40}
            enterKeyHint="done"
            spellCheck={false}
            onChange={(event) => props.onName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") props.onSave();
            }}
            className="w-full border border-white/15 bg-black px-3 py-2 text-base text-white"
            placeholder="필터 이름"
          />
        </label>
        <button type="button" onClick={props.onClose} className="px-2 py-2 text-sm text-white/70">
          닫기
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pb-4">
        <p className="text-[11px] leading-5 text-white/45">
          슬라이더는 뷰파인더에 바로 반영되고, 저장한 뒤 촬영본에도 같게 굽힙니다. 더블클릭하면 그 값만 기본으로
          돌아갑니다.
        </p>
        <label className="block text-sm">
          <span className="mb-1 block text-[11px] text-white/50">베이스 LUT</span>
          <select
            data-testid="filter-base"
            aria-label="베이스 LUT"
            value={baseValue(props.base)}
            onChange={(event) => props.onBase(decodeBase(event.target.value, props.base, props.customLuts))}
            className="w-full border border-white/15 bg-black px-2 py-2 text-base text-white"
          >
            <option value="none">없음</option>
            <optgroup label="내장 필름">
              {FILM_PRESETS.map((preset) => (
                <option key={preset.id} value={`builtin:${preset.id}`}>
                  {preset.title}
                </option>
              ))}
            </optgroup>
            {(props.customLuts.length > 0 || props.base.type === "cube") && (
              <optgroup label="CUBE">
                {props.base.type === "cube" && (
                  <option value="cube:current">{props.base.fileName} · 이 필터</option>
                )}
                {props.customLuts.map((item) => (
                  <option key={item.id} value={`session:${item.id}`}>
                    {item.fileName}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
        <EditorSlider
          field={{
            key: "lutStrength",
            label: "LUT 강도",
            min: 0,
            max: 100,
            step: 1,
            group: "톤",
            format: (value) => `${Math.round(value)}`,
          }}
          value={props.recipe.lutStrength}
          onChange={(value) => props.onRecipe("lutStrength", value)}
          onReset={() => props.onRecipe("lutStrength", NEUTRAL_RECIPE.lutStrength)}
        />
        {GROUPS.map((group) => (
          <section key={group} className="space-y-2">
            <h3 className="pt-1 text-[11px] tracking-[0.16em] text-white/45">{group}</h3>
            {FILTER_EDITOR_FIELDS.filter((field) => field.group === group).map((field) => (
              <EditorSlider
                key={field.key}
                field={field}
                value={props.recipe[field.key]}
                onChange={(value) => props.onRecipe(field.key, value)}
                onReset={() => props.onRecipe(field.key, NEUTRAL_RECIPE[field.key])}
              />
            ))}
          </section>
        ))}
      </div>
      <div className="border-t border-white/10 px-3 pt-2 pb-[max(10px,env(safe-area-inset-bottom))]">
        <button
          type="button"
          data-testid="filter-save"
          onClick={props.onSave}
          disabled={!props.name.trim()}
          className="h-12 w-full bg-[#DE1A1A] text-sm font-medium text-white disabled:opacity-40"
        >
          저장
        </button>
        <div className="mt-2 grid grid-cols-4 gap-1">
          <SmallAction label="복제" disabled={props.mode !== "edit"} onClick={props.onDuplicate} />
          <SmallAction label="삭제" disabled={props.mode !== "edit"} onClick={props.onDelete} testId="filter-delete" />
          <SmallAction label="내보내기" onClick={props.onExport} />
          <SmallAction label="가져오기" onClick={props.onImport} />
        </div>
      </div>
    </div>
  );
}

function EditorSlider({
  field,
  value,
  onChange,
  onReset,
}: {
  field: EditorField;
  value: number;
  onChange: (value: number) => void;
  onReset: () => void;
}) {
  return (
    <label className="block py-1" onDoubleClick={onReset}>
      <span className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-white/90">{field.label}</span>
        <span className="font-mono text-[11px] text-[#FF6A1A]">{field.format(value)}</span>
      </span>
      <input
        type="range"
        min={field.min}
        max={field.max}
        step={field.step}
        value={value}
        aria-label={field.label}
        onChange={(event) => onChange(Number(event.target.value))}
        onDoubleClick={(event) => {
          event.stopPropagation();
          onReset();
        }}
        className={`kino-range kino-range-lg w-full ${field.hue ? "kino-hue" : ""}`}
      />
    </label>
  );
}

function SmallAction({
  label,
  onClick,
  disabled,
  testId,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      className="border border-white/15 px-1 py-2 text-[11px] text-white disabled:opacity-35"
    >
      {label}
    </button>
  );
}

function baseValue(base: FilterBase) {
  if (base.type === "none") return "none";
  if (base.type === "builtin") return `builtin:${base.presetId}`;
  return "cube:current";
}

function decodeBase(value: string, current: FilterBase, customLuts: CustomLut[]): FilterBase {
  if (value === "none") return { type: "none" };
  if (value.startsWith("builtin:")) return { type: "builtin", presetId: value.slice("builtin:".length) };
  if (value.startsWith("session:")) {
    const found = customLuts.find((item) => item.id === value.slice("session:".length));
    if (!found) return current;
    return { type: "cube", fileName: found.fileName, lut: found.lut };
  }
  return current.type === "cube" ? current : { type: "none" };
}
