"use client";

import { ArrowUp } from "lucide-react";

interface ScrollTopPillProps {
  visible: boolean;
  onClick: () => void;
  label?: string;
}

export const ScrollTopPill = ({
  visible,
  onClick,
  label = "Ir al Top",
}: ScrollTopPillProps) => {
  if (!visible) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Volver al inicio de la cola para ver los más votados"
      className="absolute bottom-3 right-3 z-20 min-h-9 px-3 rounded-full bg-room-accent text-room-on-accent shadow-lg border border-black/20 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:opacity-95 active:scale-95 transition-all duration-120"
    >
      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
};
