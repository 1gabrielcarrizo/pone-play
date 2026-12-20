import type { Room } from "@/features/rooms/types";
import type { RoomThemePresetId } from "@/shared/lib/room-theme";
import type { MusicProviderId, RoomMode } from "@/shared/types/domain";

export interface DbRoomRow {
  id: string;
  host_id: string;
  name: string;
  slug: string;
  pin_code: string;
  mode: string;
  theme_preset: string;
  accent_color: string;
  accent_secondary: string;
  logo_url: string | null;
  music_provider: string;
  is_live: boolean;
  max_requests_per_guest: number;
  request_cooldown_seconds: number;
  require_approval: boolean;
  is_accepting_requests: boolean;
  geofence_enabled: boolean | null;
  geofence_radius_meters: number | null;
  geofence_lat: number | null;
  geofence_lng: number | null;
  created_at: string;
  updated_at: string;
}

const VALID_MODES: readonly RoomMode[] = ["party", "gym"];
const VALID_PRESETS: readonly (RoomThemePresetId | "custom" | "dynamic")[] = [
  "verde",
  "fuego",
  "cyberpunk",
  "solar",
  "custom",
  "dynamic",
];
const VALID_PROVIDERS: readonly MusicProviderId[] = ["spotify", "youtube"];

export const mapDbRoomToRoom = (row: DbRoomRow): Room => ({
  id: row.id,
  hostId: row.host_id,
  name: row.name,
  slug: row.slug,
  pinCode: row.pin_code,
  mode: VALID_MODES.includes(row.mode as RoomMode)
    ? (row.mode as RoomMode)
    : "party",
  themePreset: VALID_PRESETS.includes(
    row.theme_preset as RoomThemePresetId | "custom" | "dynamic"
  )
    ? (row.theme_preset as RoomThemePresetId | "custom" | "dynamic")
    : "verde",
  accentColor: row.accent_color ?? "#10B981",
  accentSecondary: row.accent_secondary ?? row.accent_color ?? "#10B981",
  logoUrl: row.logo_url ?? null,
  musicProvider: VALID_PROVIDERS.includes(row.music_provider as MusicProviderId)
    ? (row.music_provider as MusicProviderId)
    : "spotify",
  isLive: Boolean(row.is_live),
  maxRequestsPerGuest: row.max_requests_per_guest ?? 0,
  requestCooldownSeconds: row.request_cooldown_seconds ?? 0,
  requireApproval: Boolean(row.require_approval),
  isAcceptingRequests: Boolean(row.is_accepting_requests),
  geofenceEnabled: Boolean(row.geofence_enabled),
  geofenceRadiusMeters: row.geofence_radius_meters ?? 150,
  geofenceLat: row.geofence_lat ?? null,
  geofenceLng: row.geofence_lng ?? null,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const randomAlphaNumeric = (length = 4): string => {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return result;
};

export const generateRoomSlug = (name: string, withSuffix = false): string => {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);

  const safeBase = base || "sala";
  return withSuffix ? `${safeBase}-${randomAlphaNumeric(4)}` : safeBase;
};

export const generateRoomPin = (): string => {
  const numeric = Math.floor(1000 + Math.random() * 9000);
  return String(numeric);
};

const ALLOWED_LOGO_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);
const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024;

export const validateLogoFile = (file?: File | null): string | null => {
  if (!file) {
    return "Selecciona una imagen para el logo.";
  }
  if (!ALLOWED_LOGO_TYPES.has(file.type)) {
    return "Formato no soportado. Usa PNG, JPG, WebP o SVG.";
  }
  if (file.size > MAX_LOGO_SIZE_BYTES) {
    return "El logo supera el máximo permitido de 2 MB.";
  }
  return null;
};
