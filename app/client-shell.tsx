"use client";

import dynamic from "next/dynamic";

function ChassisSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-[#0A0A0A] text-[#f4f1ea]">
      <header className="flex items-center gap-2 px-4 pt-[max(12px,env(safe-area-inset-top))]">
        <span className="h-3 w-3 rounded-full bg-[#DE1A1A]" />
        <span className="text-[15px] font-semibold tracking-[0.22em]">KINO LUX</span>
      </header>
      <div className="flex flex-1 items-center justify-center text-sm tracking-[0.18em] text-white/50">
        뷰파인더를 준비하는 중
      </div>
    </div>
  );
}

const CameraApp = dynamic(() => import("@/components/CameraApp"), {
  ssr: false,
  loading: () => <ChassisSkeleton />,
});

export default function ClientShell() {
  return <CameraApp />;
}
