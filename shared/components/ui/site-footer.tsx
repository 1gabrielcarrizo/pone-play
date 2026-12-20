"use client";

import { useSyncExternalStore } from "react";

import { cn } from "@/shared/lib/cn";

const emptySubscribe = () => () => {};
const getClientYear = () => new Date().getFullYear();
const getServerFallbackYear = () => 2026;

interface SiteFooterProps {
  compact?: boolean;
}

export const SiteFooter = ({ compact = false }: SiteFooterProps) => {
  const year = useSyncExternalStore(
    emptySubscribe,
    getClientYear,
    getServerFallbackYear
  );

  return (
    <footer
      className={cn(
        "w-full pt-gutter-md border-t border-outline-variant flex flex-col items-center justify-between gap-gutter-xs text-xs text-on-surface-variant text-center",
        !compact && "sm:flex-row sm:gap-gutter-sm sm:text-left"
      )}
    >
      <span>
        © {year} <strong className="text-on-surface font-semibold">PonePlay</strong>.
        Todos los derechos reservados.
      </span>
      <span>Música colaborativa en vivo para fiestas y gimnasios</span>
    </footer>
  );
};
