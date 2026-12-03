"use client";

import { useEffect, useState } from "react";
import { isMobileDevice } from "@/lib/files";
import type { FilmFrame } from "@/lib/types";

type FilmRollModalProps = {
  frames: FilmFrame[];
  onClose: () => void;
  onShare: (frame: FilmFrame) => void;
  onDelete: (id: string) => void;
};

export default function FilmRollModal({ frames, onClose, onShare, onDelete }: FilmRollModalProps) {
  const [index, setIndex] = useState(0);
  const [mobile] = useState(() => isMobileDevice());
  const safeIndex = Math.min(index, Math.max(0, frames.length - 1));
  const frame = frames[safeIndex] ?? null;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="필름 롤"
        className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto bg-[#161616] p-4 shadow-2xl sm:mx-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm tracking-[0.18em] text-white">필름 롤 · {frames.length}컷</h2>
          <button type="button" onClick={onClose} className="px-2 py-1 text-sm text-white/70" autoFocus>
            닫기
          </button>
        </div>
        {frame ? (
          <>
            <div className="bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={frame.url} alt={frame.name} className="mx-auto max-h-[52dvh] w-auto max-w-full object-contain" />
            </div>
            <p className="mt-2 font-mono text-[11px] text-white/50">{frame.name}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => onShare(frame)} className="bg-[#DE1A1A] px-4 py-2 text-sm text-white">
                {mobile ? "공유" : "저장"}
              </button>
              <button
                type="button"
                onClick={() => onDelete(frame.id)}
                className="border border-white/15 px-4 py-2 text-sm text-white"
              >
                삭제
              </button>
            </div>
          </>
        ) : (
          <p className="border border-dashed border-white/15 px-4 py-10 text-center text-sm text-white/50">
            아직 현상한 프레임이 없습니다. 셔터를 누르면 여기에 쌓입니다.
          </p>
        )}
        {frames.length > 0 && (
          <div className="mt-4 overflow-x-auto bg-[#2a241c] px-2 py-3">
            <div className="flex gap-2">
              {frames.map((item, itemIndex) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIndex(itemIndex)}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden border-2 ${
                    itemIndex === safeIndex ? "border-[#DE1A1A]" : "border-transparent"
                  }`}
                  aria-label={item.name}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.url} alt="" className="h-full w-full object-cover" />
                  <span className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-[radial-gradient(circle,#0A0A0A_1.5px,transparent_1.8px)] bg-[length:6px_8px] bg-center" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
