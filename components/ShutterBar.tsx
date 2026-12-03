"use client";

type ShutterBarProps = {
  count: number;
  thumbUrl: string | null;
  disabled: boolean;
  onOpenRoll: () => void;
  onShutter: () => void;
  onOsCamera: () => void;
  onAlbum: () => void;
};

export default function ShutterBar({
  count,
  thumbUrl,
  disabled,
  onOpenRoll,
  onShutter,
  onOsCamera,
  onAlbum,
}: ShutterBarProps) {
  return (
    <footer className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#0A0A0A] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      <button type="button" onClick={onOpenRoll} className="relative h-14 w-14 shrink-0" aria-label="필름 롤">
        {thumbUrl ? (
          // Blob previews are session-local; next/image cannot optimize them.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbUrl} alt="최근 프레임" className="h-full w-full object-cover" data-testid="film-thumb" />
        ) : (
          <span className="flex h-full w-full items-center justify-center border border-dashed border-white/25 text-[10px] text-white/40">
            필름
          </span>
        )}
        <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#DE1A1A] px-1 font-mono text-[10px] text-white">
          {count}
        </span>
      </button>
      <button
        type="button"
        aria-label="셔터"
        disabled={disabled}
        onClick={onShutter}
        className="relative h-[76px] w-[76px] shrink-0 rounded-full border-2 border-[#2a2a2a] bg-[#111] shadow-[inset_0_0_0_3px_#DE1A1A] transition active:scale-95 disabled:opacity-40"
      >
        <span className="absolute inset-3 rounded-full bg-[#1a1a1a] shadow-[inset_0_8px_12px_rgba(255,255,255,0.06)]" />
        <span className="sr-only">촬영</span>
      </button>
      <div className="flex gap-2">
        <SmallButton label="OS 카메라" onClick={onOsCamera} />
        <SmallButton label="앨범" onClick={onAlbum} />
      </div>
    </footer>
  );
}

function SmallButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-14 w-14 flex-col items-center justify-center border border-white/15 text-[10px] leading-tight text-white/80"
    >
      {label === "앨범" ? <AlbumIcon /> : <CameraIcon />}
      <span className="mt-1">{label}</span>
    </button>
  );
}

function CameraIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="fill-none stroke-current">
      <rect x="1.5" y="4" width="13" height="9" rx="1.2" strokeWidth="1.2" />
      <circle cx="8" cy="8.5" r="2.2" strokeWidth="1.2" />
      <path d="M6 4l1-1.5h2L10 4" strokeWidth="1.2" />
    </svg>
  );
}

function AlbumIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="fill-none stroke-current">
      <rect x="2" y="3" width="12" height="10" rx="1" strokeWidth="1.2" />
      <path d="M2.5 11.5l3-3 2 2 2-2.5 3.5 3.5" strokeWidth="1.2" />
    </svg>
  );
}
