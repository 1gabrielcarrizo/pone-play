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

interface SpotifyPlaylistPagePayload {
  items?: SpotifyPlaylistTrackEntry[];
  total?: number;
  limit?: number;
}

const PAGE_SIZE = 50;
const MAX_PLAYLIST_TRACKS = 500;

const parseTracksFromEntries = (
  entries: SpotifyPlaylistTrackEntry[] = []
): NormalizedTrack[] => {
  const tracks: NormalizedTrack[] = [];
  for (const entry of entries) {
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
  return tracks;
};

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
    let basePath = `/playlists/${encodeURIComponent(safeId)}/items`;
    let firstResponse = await spotifyHostApiFetch(
      `${basePath}?limit=${PAGE_SIZE}&offset=0`
    );

    if (firstResponse.status === 404) {
      basePath = `/playlists/${encodeURIComponent(safeId)}/tracks`;
      firstResponse = await spotifyHostApiFetch(
        `${basePath}?limit=${PAGE_SIZE}&offset=0`
      );
    }

    if (!firstResponse.ok) {
      return NextResponse.json(
        {
          tracks: [],
          error: `No pudimos leer las canciones de la playlist (${firstResponse.status}).`,
        },
        { status: firstResponse.status === 403 ? 403 : 502 }
      );
    }

    const firstPage = (await firstResponse.json()) as SpotifyPlaylistPagePayload;
    const allTracks = parseTracksFromEntries(firstPage.items);
    const total = Math.min(firstPage.total ?? allTracks.length, MAX_PLAYLIST_TRACKS);

    // Traer páginas restantes en paralelo para cargar playlists completas rápido (hasta 500 temas)
    const offsets: number[] = [];
    for (let offset = PAGE_SIZE; offset < total; offset += PAGE_SIZE) {
      offsets.push(offset);
    }

    if (offsets.length > 0) {
      const restPages = await Promise.all(
        offsets.map(async (offset) => {
          const res = await spotifyHostApiFetch(
            `${basePath}?limit=${PAGE_SIZE}&offset=${offset}`
          );
          if (!res.ok) return [];
          const data = (await res.json()) as SpotifyPlaylistPagePayload;
          return parseTracksFromEntries(data.items);
        })
      );

      for (const pageTracks of restPages) {
        allTracks.push(...pageTracks);
      }
    }

    // Deduplicar canciones repetidas dentro de la misma playlist
    const seen = new Set<string>();
    const uniqueTracks = allTracks.filter((track) => {
      if (seen.has(track.externalTrackId)) return false;
      seen.add(track.externalTrackId);
      return true;
    });

    return NextResponse.json({ tracks: uniqueTracks });
  } catch {
    return NextResponse.json(
      { tracks: [], error: "Error obteniendo los temas de la playlist." },
      { status: 500 }
    );
  }
}
