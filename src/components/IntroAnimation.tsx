"use client";

import { useEffect, useState } from "react";

const introKey = "ai-study-assistant:intro-seen";

export function IntroAnimation() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (window.localStorage.getItem(introKey)) {
      return;
    }

    setIsVisible(true);
    window.localStorage.setItem(introKey, "true");
    const timeout = window.setTimeout(() => setIsVisible(false), 2400);
    return () => window.clearTimeout(timeout);
  }, []);

  if (!isVisible) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#05070d] text-cyber-text">
      <div className="intro-grid absolute inset-0 opacity-60" />
      <div className="relative grid gap-5 text-center">
        <div className="mx-auto grid h-24 w-24 place-items-center rounded-2xl border border-cyber-cyan/60 bg-cyber-cyan/10 shadow-[0_0_40px_rgba(39,226,255,0.18)]">
          <span className="text-4xl font-black">AI</span>
        </div>
        <div>
          <p className="text-sm font-black uppercase tracking-[0.45em] text-cyber-cyan">
            Study System
          </p>
          <h1 className="mt-3 text-4xl font-black tracking-wide md:text-6xl">
            Aprende con foco
          </h1>
          <p className="mt-3 text-sm text-cyber-muted">
            PDF · IA · Mapas · Repaso
          </p>
        </div>
      </div>
    </div>
  );
}
