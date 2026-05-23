"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect } from "react";

type AppModalProps = {
  isOpen: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onClose: () => void;
  onConfirm?: () => void;
};

export function AppModal({
  isOpen,
  title,
  children,
  confirmLabel = "Entendido",
  cancelLabel = "Cerrar",
  onClose,
  onConfirm
}: AppModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-[#05070d]/80 px-4 py-6 backdrop-blur-md"
      role="dialog"
    >
      <div className="cyber-panel w-full max-w-lg p-5 shadow-[0_24px_90px_rgba(0,0,0,0.45)]">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-xl font-black text-cyber-text">{title}</h2>
          <button
            aria-label="Cerrar modal"
            className="rounded-md border border-white/10 p-2 text-cyber-muted transition hover:border-cyber-cyan/60 hover:text-cyber-cyan"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 text-sm leading-7 text-cyber-muted">{children}</div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            className="rounded-md border border-white/10 px-4 py-2 text-sm font-bold text-cyber-text transition hover:border-cyber-cyan/60"
            onClick={onClose}
            type="button"
          >
            {cancelLabel}
          </button>
          {onConfirm ? (
            <button
              className="rounded-md bg-cyber-cyan px-4 py-2 text-sm font-black text-[#061015] transition hover:bg-cyber-mint"
              onClick={onConfirm}
              type="button"
            >
              {confirmLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
