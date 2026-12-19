import type { HostSpotifyPlaylist } from "@/app/api/spotify/playlists/route";
import type { PlaybackDevice, PlaybackState } from "@/features/player/types";
import type { NormalizedTrack } from "@/shared/types/domain";

export interface SpotifyPlayerResponse {
  playback: PlaybackState | null;
  devices: PlaybackDevice[];
  error?: string;
}

export const fetchSpotifyPlayerState = async (): Promise<SpotifyPlayerResponse> => {
  const response = await fetch("/api/spotify/player", { cache: "no-store" });
  const data = (await response.json()) as SpotifyPlayerResponse;

  if (!response.ok) {
    throw new Error(data.error ?? "No pudimos leer el estado de Spotify.");
  }

  return {
    playback: data.playback ?? null,
    devices: data.devices ?? [],
  };
};

type PlayerCommandPayload =
  | { action: "play"; trackUri?: string; deviceId?: string }
  | { action: "pause"; deviceId?: string }
  | { action: "next"; deviceId?: string }
  | { action: "previous"; deviceId?: string }
  | { action: "seek"; positionMs: number; deviceId?: string }
  | { action: "volume"; volumePercent: number; deviceId?: string }
  | { action: "enqueue"; trackUri: string; deviceId?: string }
  | { action: "transfer"; deviceId: string; play?: boolean };

export const sendSpotifyPlayerCommand = async (
  payload: PlayerCommandPayload
): Promise<void> => {
  const response = await fetch("/api/spotify/player", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.ok) {
    return;
  }

  const data = (await response.json().catch(() => ({}))) as { error?: string };
  throw new Error(data.error ?? "No pudimos controlar el reproductor de Spotify.");
};

export const fetchHostSpotifyPlaylists = async (): Promise<{
  playlists: HostSpotifyPlaylist[];
  reauthRequired?: boolean;
  error?: string;
}> => {
  const response = await fetch("/api/spotify/playlists", { cache: "no-store" });
  const data = (await response.json()) as {
    playlists?: HostSpotifyPlaylist[];
    reauthRequired?: boolean;
    error?: string;
  };

  if (!response.ok) {
    return {
      playlists: [],
      reauthRequired: data.reauthRequired ?? response.status === 401,
      error: data.error ?? "No pudimos cargar tus playlists.",
    };
  }

  return { playlists: data.playlists ?? [] };
};

export const fetchSpotifyPlaylistTracks = async (
  playlistId: string
): Promise<NormalizedTrack[]> => {
  const response = await fetch(
    `/api/spotify/playlists/${encodeURIComponent(playlistId)}/tracks`,
    { cache: "no-store" }
  );
  const data = (await response.json()) as {
    tracks?: NormalizedTrack[];
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error ?? "No pudimos leer las canciones de la playlist.");
  }

  return data.tracks ?? [];
};
