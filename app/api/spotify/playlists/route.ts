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

const MAX_PLAYLIST_PAGES = 4;
const PAGE_LIMIT = 50;

export async function GET() {
  try {
    const allItems: SpotifyPlaylistRaw[] = [];
    let offset = 0;

    for (let page = 0; page < MAX_PLAYLIST_PAGES; page += 1) {
      const response = await spotifyHostApiFetch(
        `/me/playlists?limit=${PAGE_LIMIT}&offset=${offset}`
      );

      if (response.status === 401 || response.status === 403) {
        return NextResponse.json(
          {
            playlists: [],
            reauthRequired: true,
            error:
              "Cierra sesión y vuelve a entrar con Spotify una vez para autorizar la lectura de todas tus playlists.",
          },
          { status: 403 }
        );
      }

      if (!response.ok) {
        if (allItems.length > 0) {
          break;
        }
        return NextResponse.json(
          {
            playlists: [],
            error: `No pudimos cargar tus playlists (${response.status}).`,
          },
          { status: 502 }
        );
      }

      const data = (await response.json()) as {
        items?: SpotifyPlaylistRaw[];
        next?: string | null;
      };

      const batch = data.items ?? [];
      allItems.push(...batch);

      if (!data.next || batch.length < PAGE_LIMIT) {
        break;
      }
      offset += PAGE_LIMIT;
    }

    const playlists: HostSpotifyPlaylist[] = allItems
      .filter((pl) => Boolean(pl?.id))
      .map((pl) => ({
        id: pl.id,
        name: pl.name || "Playlist sin nombre",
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
