"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ListMusic, Loader2, Plus } from "lucide-react";
import { SpotifyLoginButton } from "@/features/auth/components/spotify-login-button";
import {
  fetchHostSpotifyPlaylists,
  fetchSpotifyPlaylistTracks,
} from "@/features/player/services/spotify-player-client";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { NormalizedTrack } from "@/shared/types/domain";

interface HostPlaylistsPanelProps {
  roomId: string;
  onImportTracks: (tracks: NormalizedTrack[], playlistName: string) => Promise<number>;
}

export const HostPlaylistsPanel = ({
  roomId,
  onImportTracks,
}: HostPlaylistsPanelProps) => {
  const [importingId, setImportingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const playlistsQuery = useQuery({
    queryKey: ["host-spotify-playlists"],
    queryFn: fetchHostSpotifyPlaylists,
    staleTime: 5 * 60_000,
    retry: 0,
  });

  const playlists = playlistsQuery.data?.playlists ?? [];
  const reauthRequired = Boolean(playlistsQuery.data?.reauthRequired);
  const loadError = playlistsQuery.data?.error;

  const handleLoadPlaylist = async (playlistId: string, name: string) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setImportingId(playlistId);

    try {
      const tracks = await fetchSpotifyPlaylistTracks(playlistId);
      if (tracks.length === 0) {
        setErrorMessage("Esta playlist no tiene canciones reproducibles.");
        return;
      }
      const addedCount = await onImportTracks(tracks, name);
      setStatusMessage(
        addedCount > 0
          ? `Se cargaron ${addedCount} temas de "${name}" en la cola.`
          : `Los temas de "${name}" ya estaban en la cola.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No pudimos importar esta playlist."
      );
    } finally {
      setImportingId(null);
    }
  };

  return (
    <Card className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListMusic className="w-5 h-5 text-room-accent shrink-0" aria-hidden="true" />
          <div>
            <h2 className="font-headline text-base font-semibold text-on-surface">
              Mis Playlists de Spotify
            </h2>
            <p className="text-xs text-on-surface-variant">
              Carga una playlist entera en la cola con un clic como base musical.
            </p>
          </div>
        </div>
      </div>

      {statusMessage ? (
        <p
          role="status"
          className="text-xs rounded-md bg-room-accent-soft text-room-accent font-semibold px-3 py-2 flex items-center gap-1.5"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </p>
      ) : null}

      {errorMessage || loadError ? (
        <p
          role="alert"
          className="text-xs rounded-md bg-error-container text-on-error-container px-3 py-2"
        >
          {errorMessage ?? loadError}
        </p>
      ) : null}

      {reauthRequired ? (
        <div className="pt-1">
          <SpotifyLoginButton
            label="Autorizar lectura de playlists"
            nextPath={`/host/rooms/${roomId}`}
          />
        </div>
      ) : null}

      {playlistsQuery.isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-14 w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
        </div>
      ) : null}

      {!playlistsQuery.isLoading && !reauthRequired && playlists.length === 0 ? (
        <p className="text-xs text-on-surface-variant py-3 text-center">
          No encontramos playlists en tu cuenta de Spotify.
        </p>
      ) : null}

      {!playlistsQuery.isLoading && playlists.length > 0 ? (
        <ul className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
          {playlists.map((playlist) => {
            const isThisLoading = importingId === playlist.id;
            return (
              <li
                key={playlist.id}
                className="rounded-md bg-surface-container-low border border-outline-variant p-2 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-sm overflow-hidden bg-surface border border-outline-variant flex items-center justify-center shrink-0">
                    {playlist.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={playlist.coverUrl}
                        alt={`Portada de ${playlist.name}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ListMusic className="w-4 h-4 text-on-surface-variant" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-on-surface truncate">
                      {playlist.name}
                    </p>
                    <p className="text-[11px] text-on-surface-variant font-mono tabular-nums truncate">
                      {playlist.trackCount} temas • {playlist.ownerName}
                    </p>
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={importingId !== null}
                  onClick={() => handleLoadPlaylist(playlist.id, playlist.name)}
                  className="shrink-0"
                >
                  {isThisLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 text-room-accent" />
                  )}
                  <span>{isThisLoading ? "Cargando..." : "Cargar"}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </Card>
  );
};
