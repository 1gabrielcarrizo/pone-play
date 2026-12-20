"use client";

import { useEffect, useState } from "react";
import {
  extractCoverPalette,
  type CoverPalette,
} from "@/shared/lib/cover-color";

/**
 * Extrae el color vibrante dominante de la portada actual solo cuando `enabled` es true.
 * Mantiene el resultado por URL para evitar trabajo innecesario de canvas.
 */
export const useCoverPalette = (
  coverUrl?: string | null,
  enabled = true
): CoverPalette | null => {
  const [entry, setEntry] = useState<{
    url: string;
    palette: CoverPalette | null;
  } | null>(null);

  useEffect(() => {
    if (!enabled || !coverUrl) {
      return;
    }

    let active = true;
    void extractCoverPalette(coverUrl).then((palette) => {
      if (active) {
        setEntry({ url: coverUrl, palette });
      }
    });

    return () => {
      active = false;
    };
  }, [coverUrl, enabled]);

  // Conserva la paleta anterior mientras carga la nueva portada para evitar destellos del color por defecto
  if (!enabled || !coverUrl) {
    return null;
  }

  return entry?.palette ?? null;
};
