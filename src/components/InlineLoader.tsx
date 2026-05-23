"use client";

import { Loader2 } from "lucide-react";

export function InlineLoader({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center justify-center gap-2">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </span>
  );
}

export function LoadingBanner({ label }: { label: string }) {
  return (
    <div className="cyber-panel mt-4 flex items-center gap-3 p-4 text-sm font-bold text-cyber-text">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-md border border-cyber-cyan/40 bg-cyber-cyan/10">
        <span className="absolute h-5 w-5 animate-ping rounded-full border border-cyber-cyan/50" />
        <Loader2 className="h-5 w-5 animate-spin text-cyber-cyan" />
      </span>
      {label}
    </div>
  );
}
