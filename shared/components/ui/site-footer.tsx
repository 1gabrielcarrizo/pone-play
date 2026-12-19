"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};
const getClientYear = () => new Date().getFullYear();
const getServerFallbackYear = () => 2026;

export const SiteFooter = () => {
  const year = useSyncExternalStore(
    emptySubscribe,
    getClientYear,
    getServerFallbackYear
  );

  return (
    <footer className="w-full pt-gutter-md border-t border-outline-variant flex flex-col sm:flex-row items-center justify-between gap-gutter-sm text-xs text-on-surface-variant text-center sm:text-left">
      <span>
        © {year} <strong className="text-on-surface font-semibold">PonePlay</strong>.
        Todos los derechos reservados.
      </span>
      <span>Música colaborativa en vivo para fiestas y gimnasios</span>
    </footer>
  );
};
