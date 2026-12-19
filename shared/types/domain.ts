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

export interface GenreSubcategory {
  label: string;
  query: string;
}

export interface GenreCategory {
  label: string;
  query: string;
  subcategories: readonly GenreSubcategory[];
}

export const ROOM_MODE_GENRES: Record<RoomMode, readonly GenreCategory[]> = {
  party: [
    {
      label: "Pop",
      query: "pop hits",
      subcategories: [
        { label: "Pop Latino", query: "pop latino" },
        { label: "Pop 2000s", query: "pop 2000s" },
        { label: "Pop 90s", query: "pop 90s" },
        { label: "Pop 80s", query: "pop 80s" },
        { label: "Pop Inglés", query: "top pop english" },
        { label: "Indie Pop", query: "indie pop" },
        { label: "Synth Pop", query: "synth pop" },
      ],
    },
    {
      label: "Rock",
      query: "rock hits",
      subcategories: [
        { label: "Rock Nacional", query: "rock nacional argentino" },
        { label: "Rock 80s", query: "rock 80s classics" },
        { label: "Rock 90s", query: "rock 90s" },
        { label: "Rock 2000s", query: "rock 2000s" },
        { label: "Rock Alternativo", query: "alternative rock" },
        { label: "Hard Rock", query: "hard rock" },
        { label: "Indie Rock", query: "indie rock" },
      ],
    },
    {
      label: "Urbano",
      query: "urbano hits",
      subcategories: [
        { label: "Reggaetón", query: "reggaeton" },
        { label: "Reggaetón Viejo", query: "reggaeton viejo clasico" },
        { label: "Trap Argentino", query: "trap argentino" },
        { label: "Hip Hop", query: "hip hop hits" },
        { label: "R&B", query: "r&b hits" },
        { label: "RKT", query: "rkt fiesta" },
      ],
    },
    {
      label: "Electrónica",
      query: "electronic dance hits",
      subcategories: [
        { label: "House", query: "house music" },
        { label: "Tech House", query: "tech house" },
        { label: "Techno", query: "techno" },
        { label: "EDM Fiesta", query: "edm festival hits" },
        { label: "Deep House", query: "deep house" },
        { label: "Progressive", query: "progressive house" },
      ],
    },
    {
      label: "Fiesta Latina",
      query: "fiesta latina hits",
      subcategories: [
        { label: "Cachengue", query: "cachengue fiesta" },
        { label: "Cumbia", query: "cumbia argentina" },
        { label: "Cumbia Pop", query: "cumbia pop" },
        { label: "Cuarteto", query: "cuarteto cordobes" },
        { label: "Salsa / Bachata", query: "bachata salsa hits" },
      ],
    },
    {
      label: "Retro / Clásicos",
      query: "party classics hits",
      subcategories: [
        { label: "Disco 70s", query: "disco 70s" },
        { label: "Clásicos 80s", query: "80s party hits" },
        { label: "Clásicos 90s", query: "90s party hits" },
        { label: "Clásicos 2000s", query: "2000s party hits" },
        { label: "Funk / Groove", query: "funk groove" },
      ],
    },
    {
      label: "Indie / Chill",
      query: "indie chill",
      subcategories: [
        { label: "Indie Argentino", query: "indie argentino" },
        { label: "Lo-Fi / Chill", query: "chill lounge" },
        { label: "Nu-Disco", query: "nu disco" },
        { label: "Soul / Funk", query: "soul funk" },
      ],
    },
  ],
  gym: [
    {
      label: "Cardio / Alto BPM",
      query: "workout cardio high bpm",
      subcategories: [
        { label: "Running 160+ BPM", query: "running workout hits" },
        { label: "HIIT", query: "hiit workout" },
        { label: "Spinning", query: "cycling workout" },
        { label: "Beast Mode", query: "beast mode workout" },
      ],
    },
    {
      label: "Phonk / Hard",
      query: "gym phonk",
      subcategories: [
        { label: "Drift Phonk", query: "drift phonk" },
        { label: "Brazilian Phonk", query: "brazilian phonk" },
        { label: "Hardstyle", query: "gym hardstyle" },
        { label: "Workout Bass", query: "gym bass boost" },
      ],
    },
    {
      label: "Rock / Metal",
      query: "workout rock",
      subcategories: [
        { label: "Hard Rock", query: "hard rock workout" },
        { label: "Heavy Metal", query: "heavy metal gym" },
        { label: "Nu Metal", query: "nu metal" },
        { label: "Punk Rock", query: "punk rock energy" },
        { label: "Rock Nacional", query: "rock nacional energia" },
      ],
    },
    {
      label: "Electrónica / EDM",
      query: "edm workout",
      subcategories: [
        { label: "Techno", query: "peak time techno" },
        { label: "Drum & Bass", query: "drum and bass" },
        { label: "House Energy", query: "workout house" },
        { label: "Dubstep", query: "dubstep workout" },
      ],
    },
    {
      label: "Hip Hop / Trap",
      query: "hip hop workout",
      subcategories: [
        { label: "Rap Motivación", query: "hip hop gym motivation" },
        { label: "Trap USA", query: "trap workout" },
        { label: "Trap Latino", query: "trap latino gym" },
        { label: "Old School Rap", query: "90s hip hop workout" },
      ],
    },
    {
      label: "Pop / Latino",
      query: "pop workout hits",
      subcategories: [
        { label: "Pop Cardio", query: "pop cardio hits" },
        { label: "Reggaetón Gym", query: "reggaeton workout" },
        { label: "Pop 2000s", query: "2000s workout pop" },
        { label: "80s Training", query: "80s training montage" },
      ],
    },
  ],
} as const;
