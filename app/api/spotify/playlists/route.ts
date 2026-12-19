import { NextResponse } from "next/server";
import { spotifyHostApiFetch } from "@/features/player/adapters/spotify-host-server";

interface SpotifyPlaylistRaw {
  id: string;
  name: string;
  images?: Array<{ url: string }>;
  tracks?: { total?: number };
  items?: { total?: number };
  owner?: { display_name?: string };
}

export interface HostSpotifyPlaylist {
  id: string;
  name: string;
  coverUrl: string | null;
  trackCount: number;
  ownerName: string;
}

export async function GET() {
  try {
    const response = await spotifyHostApiFetch("/me/playlists?limit=30");

    if (response.status === 401 || response.status === 403) {
      return NextResponse.json(
        {
          playlists: [],
          reauthRequired: true,
          error:
            "Cierra sesión y vuelve a entrar con Spotify una vez para autorizar la lectura de tus playlists.",
        },
        { status: 403 }
      );
    }

    if (!response.ok) {
      return NextResponse.json(
        { playlists: [], error: `No pudimos cargar tus playlists (${response.status}).` },
        { status: 502 }
      );
    }

    const data = (await response.json()) as { items?: SpotifyPlaylistRaw[] };
    const playlists: HostSpotifyPlaylist[] = (data.items ?? []).map((pl) => ({
      id: pl.id,
      name: pl.name,
      coverUrl: pl.images?.[0]?.url ?? null,
      trackCount: pl.tracks?.total ?? pl.items?.total ?? 0,
      ownerName: pl.owner?.display_name ?? "Spotify",
    }));

    return NextResponse.json({ playlists });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    const status =
      message === "UNAUTHORIZED" ||
      message === "SPOTIFY_NOT_CONNECTED" ||
      message === "SPOTIFY_REAUTH_REQUIRED"
        ? 401
        : 500;
    return NextResponse.json(
      {
        playlists: [],
        reauthRequired: status === 401,
        error: "Reconecta tu cuenta de Spotify para ver tus playlists.",
      },
      { status }
    );
  }
}
