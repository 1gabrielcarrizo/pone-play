import { getSpotifyAppAccessToken } from "@/features/player/adapters/spotify-client-credentials";
import type { NormalizedTrack } from "@/shared/types/domain";

interface SpotifyImage {
  url: string;
  width?: number;
  height?: number;
}

interface SpotifyTrackItem {
  id: string;
  uri: string;
  name: string;
  duration_ms: number;
  artists?: Array<{ name: string }>;
  album?: {
    name?: string;
    images?: SpotifyImage[];
  };
}

interface SpotifySearchResponse {
  tracks?: {
    items?: SpotifyTrackItem[];
  };
}

const pickTrackCover = (images?: SpotifyImage[]): string | null => {
  if (!images || images.length === 0) {
    return null;
  }
  return images[1]?.url ?? images[0]?.url ?? null;
};

export const searchSpotifyTracks = async (
  rawQuery: string,
  limit = 10
): Promise<NormalizedTrack[]> => {
  const query = rawQuery.trim();
  if (query.length < 2) {
    return [];
  }

  const token = await getSpotifyAppAccessToken();
  // Spotify 2026 Personal Tier permite hasta 10 resultados por página en /v1/search
  const safeLimit = Math.min(10, Math.max(1, Math.round(limit)));
  const url = new URL("https://api.spotify.com/v1/search");
  url.searchParams.set("q", query);
  url.searchParams.set("type", "track");
  url.searchParams.set("limit", String(safeLimit));

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Spotify Search respondió ${response.status}.`);
  }

  const payload = (await response.json()) as SpotifySearchResponse;
  const items = payload.tracks?.items ?? [];

  return items.map((item) => ({
    provider: "spotify",
    externalTrackId: item.id,
    uri: item.uri,
    title: item.name,
    artist:
      item.artists?.map((artist) => artist.name).join(", ") || "Artista desconocido",
    albumName: item.album?.name ?? null,
    coverUrl: pickTrackCover(item.album?.images),
    durationMs: item.duration_ms ?? 0,
    bpm: null,
  }));
};
