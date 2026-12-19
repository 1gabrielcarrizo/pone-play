"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import type { GenreCategory, GenreSubcategory } from "@/shared/types/domain";

interface GenreChipsBarProps {
  categories: readonly GenreCategory[];
  activeCategoryLabel: string | null;
  activeSubcategoryLabel: string | null;
  onSelectCategory: (category: GenreCategory) => void;
  onSelectSubcategory: (subcategory: GenreSubcategory) => void;
  compact?: boolean;
}

export const GenreChipsBar = ({
  categories,
  activeCategoryLabel,
  activeSubcategoryLabel,
  onSelectCategory,
  onSelectSubcategory,
  compact = false,
}: GenreChipsBarProps) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const activeCategory =
    categories.find((cat) => cat.label === activeCategoryLabel) ?? null;

  const scrollByAmount = (direction: -1 | 1) => {
    scrollerRef.current?.scrollBy({
      left: direction * 220,
      behavior: "smooth",
    });
  };

  return (
    <div className="flex flex-col gap-1.5">
      {/* Fila 1: Categorías principales */}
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
          aria-label="Categorías de género"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5 flex-1"
        >
          {categories.map((category) => {
            const isSelected = activeCategoryLabel === category.label;
            return (
              <button
                key={category.label}
                type="button"
                onClick={() => onSelectCategory(category)}
                className={cn(
                  "shrink-0 rounded-full text-xs font-semibold transition-colors duration-120 cursor-pointer",
                  compact ? "min-h-8 px-3 py-1" : "min-h-9 px-3.5 py-1.5",
                  isSelected
                    ? "bg-room-accent text-room-on-accent"
                    : "bg-surface border border-outline-variant text-on-surface-variant hover:text-on-surface"
                )}
              >
                {category.label}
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

      {/* Fila 2: Subcategorías dinámicas cuando hay una categoría activa */}
      {activeCategory && activeCategory.subcategories.length > 0 ? (
        <div
          aria-label={`Subcategorías de ${activeCategory.label}`}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 pl-1"
        >
          {activeCategory.subcategories.map((sub) => {
            const isSubSelected = activeSubcategoryLabel === sub.label;
            return (
              <button
                key={sub.label}
                type="button"
                onClick={() => onSelectSubcategory(sub)}
                className={cn(
                  "shrink-0 rounded-full text-[11px] font-semibold min-h-7 px-2.5 py-1 transition-colors duration-120 cursor-pointer border",
                  isSubSelected
                    ? "bg-room-accent-soft text-room-accent border-room-accent"
                    : "bg-surface-container-low text-on-surface-variant border-outline-variant/80 hover:text-on-surface"
                )}
              >
                {sub.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
