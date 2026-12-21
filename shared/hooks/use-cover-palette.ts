"use client";

import { useEffect, useState } from "react";
import {
  extractCoverPalette,
  getCachedCoverPalette,
  preloadCoverPalette,
  type CoverPalette,
} from "@/shared/lib/cover-color";

/**
 * Extrae el color vibrante de la portada actual (con caché sincrónica en 0ms)
 * y opcionalmente pre-calienta solo la portada #1 siguiente para cambiar al instante.
 */
export const useCoverPalette = (
  coverUrl?: string | null,
  enabled = true,
  nextCoverUrl?: string | null
): CoverPalette | null => {
  const [entry, setEntry] = useState<{
    url: string;
    palette: CoverPalette | null;
  } | null>(null);

  useEffect(() => {
    if (!enabled || !coverUrl) {
      return;
    }

    const cached = getCachedCoverPalette(coverUrl);
    if (cached) {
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

  // Pre-calienta únicamente la portada de la próxima canción #1 (1 sola imagen)
  useEffect(() => {
    if (!enabled || !nextCoverUrl) {
      return;
    }
    preloadCoverPalette(nextCoverUrl);
  }, [enabled, nextCoverUrl]);

  if (!enabled || !coverUrl) {
    return null;
  }

  return getCachedCoverPalette(coverUrl) ?? entry?.palette ?? null;
};
