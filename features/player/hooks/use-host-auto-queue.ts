"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { sendSpotifyPlayerCommand } from "@/features/player/services/spotify-player-client";
import type { PlaybackState } from "@/features/player/types";
import {
  hostAddTrackToQueue,
  hostMarkCurrentPlayed,
  hostMarkItemPlaying,
} from "@/features/queue/services/host-queue-client";
import type { QueueItem } from "@/features/queue/types";

const AUTO_ENQUEUE_WINDOW_MS = 22_000;

interface UseHostAutoQueueOptions {
  roomId: string;
  rawPlayback: PlaybackState | null;
  nowPlayingDb: QueueItem | null;
  queuedItems: QueueItem[];
  nextQueuedTrack: QueueItem | null;
  activeDeviceId?: string;
  onPlayQueueItemNow: (item: QueueItem) => Promise<void>;
  onPlaybackCleared: () => void;
}

/**
 * Automatiza la sincronización entre Spotify y la cola de la sala:
 * 1) Registra la pista actual en DB para TV e Invitados.
 * 2) Encola la siguiente ganadora 22s antes del final (soporta Crossfade 0–12s).
 * 3) Red de seguridad: auto-avanza si Spotify se detiene en 0s al finalizar un tema.
 */
export const useHostAutoQueue = ({
  roomId,
  rawPlayback,
  nowPlayingDb,
  queuedItems,
  nextQueuedTrack,
  activeDeviceId,
  onPlayQueueItemNow,
  onPlaybackCleared,
}: UseHostAutoQueueOptions) => {
  const queryClient = useQueryClient();
  const [autoEnqueuedTrackId, setAutoEnqueuedTrackId] = useState<string | null>(
    null
  );

  const enqueuedForSourceTrackRef = useRef<string | null>(null);
  const lastSyncedExternalIdRef = useRef<string | null>(null);
  const manualPauseUntilRef = useRef<number>(0);
  const manualSeekUntilRef = useRef<number>(0);
  const autoAdvancingRef = useRef<boolean>(false);
  const lastPlayingSnapshotRef = useRef<{
    externalTrackId: string;
    isPlaying: boolean;
    progressMs: number;
    durationMs: number;
  } | null>(null);

  const resetAutoEnqueue = useCallback(() => {
    enqueuedForSourceTrackRef.current = null;
    setAutoEnqueuedTrackId(null);
  }, []);

  const markManualPause = useCallback((durationMs = 8_000) => {
    manualPauseUntilRef.current = Date.now() + durationMs;
  }, []);

  const markManualSeek = useCallback((durationMs = 6_000) => {
    manualSeekUntilRef.current = Date.now() + durationMs;
  }, []);

  // 1) Sincroniza la canción activa de Spotify hacia queue_items
  useEffect(() => {
    const currentTrack = rawPlayback?.currentTrack;
    if (!currentTrack || !rawPlayback?.isPlaying) {
      return;
    }

    if (nowPlayingDb?.externalTrackId === currentTrack.externalTrackId) {
      lastSyncedExternalIdRef.current = currentTrack.externalTrackId;
      return;
    }

    if (lastSyncedExternalIdRef.current === currentTrack.externalTrackId) {
      return;
    }
    lastSyncedExternalIdRef.current = currentTrack.externalTrackId;

    const matchingQueued = queuedItems.find(
      (item) => item.externalTrackId === currentTrack.externalTrackId
    );

    const syncDb = async () => {
      try {
        if (matchingQueued) {
          await hostMarkItemPlaying(roomId, matchingQueued.id);
        } else {
          await hostAddTrackToQueue(roomId, currentTrack, "playing");
        }
        void queryClient.invalidateQueries({ queryKey: ["room-queue", roomId] });
      } catch {
        // Reintenta en el siguiente cambio de pista
      }
    };

    void syncDb();
  }, [
    rawPlayback?.currentTrack,
    rawPlayback?.isPlaying,
    nowPlayingDb?.externalTrackId,
    queuedItems,
    roomId,
    queryClient,
  ]);

  // 2) Auto-encola la siguiente ganadora 22s antes de terminar
  useEffect(() => {
    const currentTrack = rawPlayback?.currentTrack;
    if (!rawPlayback?.isPlaying || !currentTrack || !nextQueuedTrack?.trackUri) {
      return;
    }

    const remainingMs = rawPlayback.durationMs - rawPlayback.progressMs;
    if (remainingMs > AUTO_ENQUEUE_WINDOW_MS || remainingMs <= 0) {
      return;
    }

    if (enqueuedForSourceTrackRef.current === currentTrack.externalTrackId) {
      return;
    }
    enqueuedForSourceTrackRef.current = currentTrack.externalTrackId;

    void sendSpotifyPlayerCommand({
      action: "enqueue",
      trackUri: nextQueuedTrack.trackUri,
      deviceId: activeDeviceId,
    })
      .then(() => setAutoEnqueuedTrackId(nextQueuedTrack.id))
      .catch(() => {
        enqueuedForSourceTrackRef.current = null;
      });
  }, [
    rawPlayback?.isPlaying,
    rawPlayback?.currentTrack,
    rawPlayback?.durationMs,
    rawPlayback?.progressMs,
    nextQueuedTrack,
    activeDeviceId,
  ]);

  // 3) Red de seguridad si Spotify frena en 0ms o repite la misma canción al terminar
  useEffect(() => {
    const prev = lastPlayingSnapshotRef.current;
    const currentTrack = rawPlayback?.currentTrack;

    if (!rawPlayback || !currentTrack) {
      return;
    }

    const now = Date.now();
    const wasRecentlyPlaying = Boolean(prev?.isPlaying);
    const justStoppedAtStart =
      !rawPlayback.isPlaying &&
      rawPlayback.progressMs <= 1500 &&
      now > manualPauseUntilRef.current;

    const justLoopedSameTrack =
      Boolean(prev) &&
      prev!.externalTrackId === currentTrack.externalTrackId &&
      prev!.durationMs > 25_000 &&
      prev!.progressMs >= prev!.durationMs - 18_000 &&
      rawPlayback.isPlaying &&
      rawPlayback.progressMs <= 6_000 &&
      now > manualSeekUntilRef.current;

    if (
      wasRecentlyPlaying &&
      (justStoppedAtStart || justLoopedSameTrack) &&
      !autoAdvancingRef.current
    ) {
      if (nextQueuedTrack) {
        autoAdvancingRef.current = true;
        const nextToPlay = nextQueuedTrack;
        window.setTimeout(() => {
          void onPlayQueueItemNow(nextToPlay).finally(() => {
            window.setTimeout(() => {
              autoAdvancingRef.current = false;
            }, 2500);
          });
        }, 0);
      } else if (justStoppedAtStart) {
        void hostMarkCurrentPlayed(roomId).then(() => {
          void queryClient.invalidateQueries({
            queryKey: ["room-queue", roomId],
          });
          onPlaybackCleared();
        });
      }
    }

    lastPlayingSnapshotRef.current = {
      externalTrackId: currentTrack.externalTrackId,
      isPlaying: rawPlayback.isPlaying,
      progressMs: rawPlayback.progressMs,
      durationMs: rawPlayback.durationMs,
    };
  }, [
    rawPlayback,
    nextQueuedTrack,
    onPlayQueueItemNow,
    onPlaybackCleared,
    roomId,
    queryClient,
  ]);

  return {
    autoEnqueuedTrackId,
    resetAutoEnqueue,
    markManualPause,
    markManualSeek,
  };
};
