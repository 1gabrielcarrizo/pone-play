export interface CoverPalette {
  primary: string;
  secondary: string;
}

const MAX_PALETTE_CACHE = 40;
const paletteCache = new Map<string, CoverPalette>();

export const getCachedCoverPalette = (
  imageUrl?: string | null
): CoverPalette | null => {
  if (!imageUrl) return null;
  return paletteCache.get(imageUrl) ?? null;
};

const savePaletteCache = (imageUrl: string, palette: CoverPalette) => {
  if (paletteCache.size >= MAX_PALETTE_CACHE) {
    const oldestKey = paletteCache.keys().next().value;
    if (oldestKey) paletteCache.delete(oldestKey);
  }
  paletteCache.set(imageUrl, palette);
};

export const preloadCoverPalette = (imageUrl?: string | null): void => {
  if (!imageUrl || paletteCache.has(imageUrl)) return;
  void extractCoverPalette(imageUrl);
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const rgbToHex = (r: number, g: number, b: number): string => {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
};

const boostSaturationAndLightness = (
  r: number,
  g: number,
  b: number
): { primary: string; secondary: string } => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const avg = (max + min) / 2;

  // Ensure vibrant legible accent against dark canvas
  const lift = avg < 110 ? 110 - avg : 0;
  const boost = (channel: number) =>
    clamp(channel + lift + (channel - avg) * 0.45, 55, 245);

  const pr = boost(r);
  const pg = boost(g);
  const pb = boost(b);

  const secondary = rgbToHex(pr * 0.78, pg * 0.78, pb * 0.92);
  return { primary: rgbToHex(pr, pg, pb), secondary };
};

export const extractCoverPalette = (
  imageUrl?: string | null
): Promise<CoverPalette | null> => {
  if (!imageUrl || typeof window === "undefined") {
    return Promise.resolve(null);
  }

  const cached = paletteCache.get(imageUrl);
  if (cached) {
    return Promise.resolve(cached);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.drawImage(img, 0, 0, size, size);
        const pixels = ctx.getImageData(0, 0, size, size).data;

        let bestScore = -1;
        let bestRgb = { r: 16, g: 185, b: 129 };
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;

        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i] ?? 0;
          const g = pixels[i + 1] ?? 0;
          const b = pixels[i + 2] ?? 0;
          const a = pixels[i + 3] ?? 0;
          if (a < 180) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const saturation = max === 0 ? 0 : (max - min) / max;
          const brightness = (r + g + b) / 3;

          if (brightness < 30 || brightness > 235) continue;

          sumR += r;
          sumG += g;
          sumB += b;
          count += 1;

          const score = saturation * 1.6 + (brightness / 255) * 0.5;
          if (score > bestScore) {
            bestScore = score;
            bestRgb = { r, g, b };
          }
        }

        if (bestScore > 0.35) {
          const palette = boostSaturationAndLightness(
            bestRgb.r,
            bestRgb.g,
            bestRgb.b
          );
          savePaletteCache(imageUrl, palette);
          resolve(palette);
          return;
        }

        if (count > 0) {
          const palette = boostSaturationAndLightness(
            sumR / count,
            sumG / count,
            sumB / count
          );
          savePaletteCache(imageUrl, palette);
          resolve(palette);
          return;
        }

        resolve(null);
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
};
