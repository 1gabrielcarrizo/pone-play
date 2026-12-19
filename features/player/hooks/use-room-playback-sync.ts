"use client";

import { useCallback, useEffect, useState } from "react";
import { useSmoothPlaybackProgress } from "@/features/player/hooks/use-smooth-playback-progress";
import type { QueueItem } from "@/features/queue/types";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";

interface RoomPlaybackBroadcast {
  trackId: string;
  progressMs: number;
  durationMs: number;
  isPlaying: boolean;
  sentAt?: number;
}

export interface RoomPlaybackSyncState {
  isPlaying: boolean;
  durationMs: number;
  displayProgressMs: number;
  remainingMs: number;
  progressPercent: number;
  hasLiveSync: boolean;
}

/**
 * Sincroniza progreso, cuenta regresiva y estado Play/Pausa desde el Anfitrión
 * hacia Invitados y Vista TV mediante Supabase Realtime Broadcast (sin DB writes).
 */
export const useRoomPlaybackSync = (
  roomId: string,
  nowPlaying: QueueItem | null
): RoomPlaybackSyncState => {
  const [liveSync, setLiveSync] = useState<Omit<
    RoomPlaybackBroadcast,
    "sentAt"
  > | null>(null);
  const noopSeek = useCallback(() => {}, []);

  useEffect(() => {
    if (!roomId) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`room-playback-${roomId}`)
      .on("broadcast", { event: "playback_sync" }, ({ payload }) => {
        const data = payload as Partial<RoomPlaybackBroadcast> | undefined;
        if (!data?.trackId || typeof data.durationMs !== "number") {
          return;
        }
        const latencyMs =
          data.isPlaying && typeof data.sentAt === "number"
            ? Math.max(0, Math.min(2000, Date.now() - data.sentAt))
            : 0;
        setLiveSync({
          trackId: data.trackId,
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

  const isSyncedWithCurrent = Boolean(
    nowPlaying && liveSync && liveSync.trackId === nowPlaying.externalTrackId
  );

  const durationMs = isSyncedWithCurrent
    ? liveSync!.durationMs
    : (nowPlaying?.durationMs ?? 0);
  const serverProgressMs = isSyncedWithCurrent ? liveSync!.progressMs : 0;
  // Solo marcamos reproduciendo si el anfitrión confirmó isPlaying: true
  const isPlaying = isSyncedWithCurrent ? liveSync!.isPlaying : false;

  const { displayProgressMs } = useSmoothPlaybackProgress({
    trackId: nowPlaying?.externalTrackId ?? null,
    serverProgressMs,
    durationMs,
    effectivePlaying: isPlaying,
    isPlayingFromServer: isPlaying,
    onCommitSeek: noopSeek,
  });

  const progressPercent =
    durationMs > 0
      ? Math.min(100, Math.max(0, (displayProgressMs / durationMs) * 100))
      : 0;
  const remainingMs = Math.max(0, durationMs - displayProgressMs);

  return {
    isPlaying,
    durationMs,
    displayProgressMs,
    remainingMs,
    progressPercent,
    hasLiveSync: isSyncedWithCurrent,
  };
};
