export type RoomMode = "party" | "gym";

export type MusicProviderId = "spotify" | "youtube";

export type QueueItemStatus =
  | "pending_approval"
  | "queued"
  | "playing"
  | "played"
  | "skipped"
  | "removed";

export interface NormalizedTrack {
  provider: MusicProviderId;
  externalTrackId: string;
  title: string;
  artist: string;
  albumName?: string | null;
  coverUrl?: string | null;
  durationMs: number;
  bpm?: number | null;
  uri?: string | null;
}

export const ROOM_MODE_CHIPS: Record<RoomMode, readonly string[]> = {
  party: ["Cachengue", "Reggaetón", "Electrónica", "Clásicos"],
  gym: ["Alto BPM / Cardio", "Heavy Metal / Récord", "Hip Hop", "Techno"],
} as const;
