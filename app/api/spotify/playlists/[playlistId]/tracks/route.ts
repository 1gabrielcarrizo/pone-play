import { NextResponse, type NextRequest } from "next/server";
import { spotifyHostApiFetch } from "@/features/player/adapters/spotify-host-server";
import type { NormalizedTrack } from "@/shared/types/domain";

interface SpotifyPlaylistTrackEntry {
  track?: {
    id?: string | null;
    uri?: string | null;
    name?: string;
    duration_ms?: number;
    is_local?: boolean;
    artists?: Array<{ name: string }>;
    album?: {
      name?: string;
      images?: Array<{ url: string }>;
    };
  } | null;
  item?: {
    id?: string | null;
    uri?: string | null;
    name?: string;
    duration_ms?: number;
    is_local?: boolean;
    artists?: Array<{ name: string }>;
    album?: {
      name?: string;
      images?: Array<{ url: string }>;
    };
  } | null;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ playlistId: string }> }
) {
  const { playlistId } = await context.params;
  const safeId = playlistId?.trim() ?? "";

  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(safeId)) {
    return NextResponse.json(
      { tracks: [], error: "ID de playlist inválido." },
      { status: 400 }
    );
  }

  try {
    // Spotify 2026 Personal Tier supports /playlists/{id}/items (with fallback to /tracks)
    let response = await spotifyHostApiFetch(
      `/playlists/${encodeURIComponent(safeId)}/items?limit=50`
    );

    if (response.status === 404) {
      response = await spotifyHostApiFetch(
        `/playlists/${encodeURIComponent(safeId)}/tracks?limit=50`
      );
    }

    if (!response.ok) {
      return NextResponse.json(
        {
          tracks: [],
          error: `No pudimos leer las canciones de la playlist (${response.status}).`,
        },
        { status: response.status === 403 ? 403 : 502 }
      );
    }

    const payload = (await response.json()) as {
      items?: SpotifyPlaylistTrackEntry[];
    };

    const tracks: NormalizedTrack[] = [];
    for (const entry of payload.items ?? []) {
      const t = entry.item ?? entry.track;
      if (!t?.id || !t.uri || !t.name || t.is_local) {
        continue;
      }
      tracks.push({
        provider: "spotify",
        externalTrackId: t.id,
        uri: t.uri,
        title: t.name,
        artist:
          t.artists?.map((a) => a.name).join(", ") || "Artista desconocido",
        albumName: t.album?.name ?? null,
        coverUrl: t.album?.images?.[1]?.url ?? t.album?.images?.[0]?.url ?? null,
        durationMs: t.duration_ms ?? 0,
        bpm: null,
      });
    }

    return NextResponse.json({ tracks });
  } catch {
    return NextResponse.json(
      { tracks: [], error: "Error obteniendo los temas de la playlist." },
      { status: 500 }
    );
  }
}
