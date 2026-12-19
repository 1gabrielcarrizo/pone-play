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
  party: [
    "Pop",
    "Rock",
    "Rock Nacional",
    "Hip Hop",
    "Trap",
    "R&B",
    "Indie",
    "Electrónica",
    "House",
    "Techno",
    "Latino",
    "Reggaetón",
    "Cumbia",
    "Cachengue",
    "Cuarteto",
    "Funk",
    "Disco",
    "80s",
    "90s",
    "2000s",
    "Clásicos",
    "Chill",
  ],
  gym: [
    "Alto BPM / Cardio",
    "Phonk",
    "Rock",
    "Hard Rock",
    "Heavy Metal",
    "Hip Hop",
    "Trap",
    "Electrónica",
    "Techno",
    "House",
    "EDM",
    "Drum & Bass",
    "Pop",
    "Workout",
    "Motivación",
    "80s",
    "90s",
    "Latino",
  ],
} as const;
