"use client";

import { useCallback, useEffect, useState } from "react";
import type { PlaybackBroadcastSnapshot } from "@/features/player/hooks/use-host-playback-broadcast";
import { useSmoothPlaybackProgress } from "@/features/player/hooks/use-smooth-playback-progress";
import type { QueueItem } from "@/features/queue/types";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";

export interface LiveDisplayTrack {
  externalTrackId: string;
  title: string;
  artist: string;
  coverUrl: string | null;
  durationMs: number;
}

export interface RoomPlaybackSyncState {
  activeTrack: LiveDisplayTrack | null;
  isPlaying: boolean;
  durationMs: number;
  elapsedMs: number;
  remainingMs: number;
  progressPercent: number;
  hasLiveSync: boolean;
}

/**
 * Sincroniza pista actual, portada, progreso, cuenta regresiva sincronizada al segundo
 * y estado Play/Pausa desde el Anfitrión hacia Invitados y Vista TV (<100ms).
 */
export const useRoomPlaybackSync = (
  roomId: string,
  nowPlaying: QueueItem | null
): RoomPlaybackSyncState => {
  const [liveSync, setLiveSync] = useState<PlaybackBroadcastSnapshot | null>(
    null
  );
  const noopSeek = useCallback(() => {}, []);

  useEffect(() => {
    if (!roomId) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`room-playback-${roomId}`)
      .on("broadcast", { event: "playback_sync" }, ({ payload }) => {
        const data = payload as
          | Partial<PlaybackBroadcastSnapshot & { sentAt?: number }>
          | undefined;
        if (!data?.trackId || typeof data.durationMs !== "number") {
          return;
        }
        const latencyMs =
          data.isPlaying && typeof data.sentAt === "number"
            ? Math.max(0, Math.min(2000, Date.now() - data.sentAt))
            : 0;
        setLiveSync({
          trackId: data.trackId,
          title: data.title,
          artist: data.artist,
          coverUrl: data.coverUrl ?? null,
          progressMs: Math.min(
            data.durationMs,
            Math.max(0, (data.progressMs ?? 0) + latencyMs)
          ),
          durationMs: data.durationMs,
          isPlaying: Boolean(data.isPlaying),
        });
      })
      .on("broadcast", { event: "playback_cleared" }, () => {
        setLiveSync(null);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.send({
            type: "broadcast",
            event: "request_playback_sync",
            payload: {},
          });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [roomId]);

  // Si llegó broadcast con datos completos de la nueva pista, se muestra al instante sin esperar refetch de DB
  const activeTrack: LiveDisplayTrack | null =
    liveSync?.title && liveSync?.artist
      ? {
          externalTrackId: liveSync.trackId,
          title: liveSync.title,
          artist: liveSync.artist,
          coverUrl: liveSync.coverUrl ?? null,
          durationMs: liveSync.durationMs,
        }
      : nowPlaying
        ? {
            externalTrackId: nowPlaying.externalTrackId,
            title: nowPlaying.title,
            artist: nowPlaying.artist,
            coverUrl: nowPlaying.coverUrl,
            durationMs: nowPlaying.durationMs,
          }
        : null;

  const isSyncedWithActive = Boolean(
    activeTrack && liveSync && liveSync.trackId === activeTrack.externalTrackId
  );

  const durationMs = isSyncedWithActive
    ? liveSync!.durationMs
    : (activeTrack?.durationMs ?? 0);
  const serverProgressMs = isSyncedWithActive ? liveSync!.progressMs : 0;
  const isPlaying = isSyncedWithActive ? liveSync!.isPlaying : false;

  const { displayProgressMs } = useSmoothPlaybackProgress({
    trackId: activeTrack?.externalTrackId ?? null,
    serverProgressMs,
    durationMs,
    effectivePlaying: isPlaying,
    isPlayingFromServer: isPlaying,
    onCommitSeek: noopSeek,
  });

  // Ambos contadores parten de segundos enteros para cambiar exactamente en el mismo instante
  const totalSec = Math.floor(Math.max(0, durationMs) / 1000);
  const elapsedSec = Math.min(
    totalSec,
    Math.floor(Math.max(0, displayProgressMs) / 1000)
  );
  const remainingSec = Math.max(0, totalSec - elapsedSec);

  const progressPercent =
    durationMs > 0
      ? Math.min(100, Math.max(0, (displayProgressMs / durationMs) * 100))
      : 0;

  return {
    activeTrack,
    isPlaying,
    durationMs,
    elapsedMs: elapsedSec * 1000,
    remainingMs: remainingSec * 1000,
    progressPercent,
    hasLiveSync: isSyncedWithActive,
  };
};
