"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/cn";

interface GenreChipsBarProps {
  chips: readonly string[];
  activeChip: string | null;
  onSelect: (chip: string) => void;
  compact?: boolean;
}

export const GenreChipsBar = ({
  chips,
  activeChip,
  onSelect,
  compact = false,
}: GenreChipsBarProps) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    scrollerRef.current?.scrollBy({
      left: direction * 220,
      behavior: "smooth",
    });
  };

  return (
    <div className="relative flex items-center gap-1">
      <button
        type="button"
        aria-label="Desplazar géneros a la izquierda"
        onClick={() => scrollByAmount(-1)}
        className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container shrink-0 cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
      </button>

      <div
        ref={scrollerRef}
        aria-label="Filtros de género y energía"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5 flex-1"
      >
        {chips.map((chip) => {
          const isSelected = activeChip === chip;
          return (
            <button
              key={chip}
              type="button"
              onClick={() => onSelect(chip)}
              className={cn(
                "shrink-0 rounded-full text-xs font-semibold transition-colors duration-120 cursor-pointer",
                compact ? "min-h-8 px-3 py-1" : "min-h-9 px-3.5 py-1.5",
                isSelected
                  ? "bg-room-accent text-room-on-accent"
                  : "bg-surface border border-outline-variant text-on-surface-variant hover:text-on-surface"
              )}
            >
              {chip}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-label="Desplazar géneros a la derecha"
        onClick={() => scrollByAmount(1)}
        className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container shrink-0 cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
};
