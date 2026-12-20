import type { MusicProviderId, RoomMode } from "@/shared/types/domain";
import type { RoomThemePresetId } from "@/shared/lib/room-theme";

export interface Room {
  id: string;
  hostId: string;
  name: string;
  slug: string;
  pinCode: string;
  mode: RoomMode;
  themePreset: RoomThemePresetId | "custom" | "dynamic";
  accentColor: string;
  accentSecondary: string;
  logoUrl: string | null;
  musicProvider: MusicProviderId;
  isLive: boolean;
  maxRequestsPerGuest: number;
  requestCooldownSeconds: number;
  requireApproval: boolean;
  isAcceptingRequests: boolean;
  geofenceEnabled: boolean;
  geofenceRadiusMeters: number;
  geofenceLat: number | null;
  geofenceLng: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoomSession {
  id: string;
  roomId: string;
  isActive: boolean;
  startedAt: string;
  endedAt: string | null;
}
