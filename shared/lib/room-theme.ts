import type { CSSProperties } from "react";

export type RoomThemePresetId = "verde" | "fuego" | "cyberpunk" | "solar";

export interface RoomThemePreset {
  id: RoomThemePresetId;
  name: string;
  subtitle: string;
  accent: string;
  secondary: string;
  onAccent: string;
}

export const DEFAULT_ACCENT_HEX = "#10B981";
export const DEFAULT_ON_ACCENT_HEX = "#002113";

export const ROOM_THEME_PRESETS: readonly RoomThemePreset[] = [
  {
    id: "verde",
    name: "Verde Eléctrico",
    subtitle: "Activo por defecto",
    accent: "#10B981",
    secondary: "#10B981",
    onAccent: "#002113",
  },
  {
    id: "fuego",
    name: "Fuego Crossfit",
    subtitle: "Rojo & Naranja",
    accent: "#EF4444",
    secondary: "#F97316",
    onAccent: "#FFFFFF",
  },
  {
    id: "cyberpunk",
    name: "Cyberpunk Club",
    subtitle: "Magenta & Violeta",
    accent: "#EC4899",
    secondary: "#8B5CF6",
    onAccent: "#FFFFFF",
  },
  {
    id: "solar",
    name: "Modo Solar",
    subtitle: "Amarillo Intenso",
    accent: "#EAB308",
    secondary: "#EAB308",
    onAccent: "#251A00",
  },
] as const;

const HEX_COLOR_REGEX = /^#([0-9a-fA-F]{6})$/;

export const sanitizeHexColor = (
  value?: string | null,
  fallback = DEFAULT_ACCENT_HEX
): string => {
  const normalized = value?.trim().toUpperCase() ?? "";
  if (!HEX_COLOR_REGEX.test(normalized)) {
    return fallback;
  }
  return normalized;
};

const parseHexRgb = (hex: string): { r: number; g: number; b: number } => {
  const safeHex = sanitizeHexColor(hex);
  return {
    r: Number.parseInt(safeHex.slice(1, 3), 16),
    g: Number.parseInt(safeHex.slice(3, 5), 16),
    b: Number.parseInt(safeHex.slice(5, 7), 16),
  };
};

export const hexToRgba = (hex: string, alpha = 0.16): string => {
  const { r, g, b } = parseHexRgb(hex);
  const clampedAlpha = Math.min(1, Math.max(0, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
};

export const getAccessibleOnAccent = (accentHex: string): string => {
  const preset = ROOM_THEME_PRESETS.find(
    (item) => item.accent.toUpperCase() === sanitizeHexColor(accentHex)
  );
  if (preset) {
    return preset.onAccent;
  }

  const { r, g, b } = parseHexRgb(accentHex);
  const relativeLuminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return relativeLuminance > 0.56 ? "#080B0E" : "#FFFFFF";
};

export const buildRoomThemeStyle = (
  accent?: string | null,
  secondary?: string | null
): CSSProperties => {
  const safeAccent = sanitizeHexColor(accent, DEFAULT_ACCENT_HEX);
  const safeSecondary = sanitizeHexColor(secondary, safeAccent);
  const onAccent = getAccessibleOnAccent(safeAccent);

  return {
    "--room-accent": safeAccent,
    "--room-accent-secondary": safeSecondary,
    "--room-on-accent": onAccent,
    "--room-accent-soft": hexToRgba(safeAccent, 0.16),
  } as CSSProperties;
};
