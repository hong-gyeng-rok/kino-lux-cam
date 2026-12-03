"use client";

import { useEffect, useState } from "react";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function loadedResourceUrls() {
  return performance.getEntriesByType("resource").map((entry) => entry.name);
}

function postLoadedResources() {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return;
  worker.postMessage({ type: "cache-urls", urls: loadedResourceUrls() });
}

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const send = () => postLoadedResources();
    navigator.serviceWorker.addEventListener("controllerchange", send);
    window.addEventListener("load", send);
    let observer: PerformanceObserver | null = null;
    try {
      observer = new PerformanceObserver(() => send());
      observer.observe({ type: "resource", buffered: true });
    } catch {
      observer = null;
    }

    navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(send).catch(() => undefined);

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", send);
      window.removeEventListener("load", send);
      observer?.disconnect();
    };
  }, []);
  return null;
}

export function InstallHint() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    function onPrompt(event: Event) {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!prompt) return null;

  return (
    <button
      type="button"
      onClick={() => {
        void prompt.prompt().finally(() => setPrompt(null));
      }}
      className="border border-white/15 px-2 py-1 text-[10px] tracking-[0.14em] text-white/70"
    >
      설치
    </button>
  );
}
