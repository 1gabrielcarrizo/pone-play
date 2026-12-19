"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchSpotifyPlayerState,
  sendSpotifyPlayerCommand,
} from "@/features/player/services/spotify-player-client";
import { usePlayerStore } from "@/features/player/stores/player-store";
import {
  hostAddTrackToQueue,
  hostMarkItemPlaying,
} from "@/features/queue/services/host-queue-client";
import type { QueueItem } from "@/features/queue/types";

const PLAYER_POLL_MS = 3_000;
const AUTO_ENQUEUE_WINDOW_MS = 14_000;
const MIN_REMAINING_FOR_ENQUEUE_MS = 2_000;

interface UseHostPlayerOptions {
  roomId: string;
  nowPlayingDb: QueueItem | null;
  queuedItems: QueueItem[];
}

export const useHostPlayer = ({
  roomId,
  nowPlayingDb,
  queuedItems,
}: UseHostPlayerOptions) => {
  const queryClient = useQueryClient();
  const syncFromPlayback = usePlayerStore((state) => state.syncFromPlayback);
  const [commandError, setCommandError] = useState<string | null>(null);
  const [autoEnqueuedTrackId, setAutoEnqueuedTrackId] = useState<string | null>(
    null
  );
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(
    undefined
  );

  // Refs to prevent duplicate auto-enqueue or DB sync calls between polls
  const enqueuedForCurrentTrackRef = useRef<string | null>(null);
  const lastSyncedExternalIdRef = useRef<string | null>(null);

  const playerQuery = useQuery({
    queryKey: ["host-spotify-player", roomId],
    queryFn: fetchSpotifyPlayerState,
    refetchInterval: PLAYER_POLL_MS,
    retry: 0,
  });

  const playback = playerQuery.data?.playback ?? null;
  const devices = playerQuery.data?.devices ?? [];
  const activeDeviceId =
    selectedDeviceId ?? playback?.activeDevice?.id ?? devices[0]?.id;

  // Sync Zustand global playback store
  useEffect(() => {
    syncFromPlayback(playback);
  }, [playback, syncFromPlayback]);

  // Sync currently playing Spotify track into room DB so Guests & TV stay live
  useEffect(() => {
    const currentTrack = playback?.currentTrack;
    if (!currentTrack || !playback?.isPlaying) {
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
        // Non-blocking sync; retries on next track change
      }
    };

    void syncDb();
  }, [
    playback?.currentTrack,
    playback?.isPlaying,
    nowPlayingDb?.externalTrackId,
    queuedItems,
    roomId,
    queryClient,
  ]);

  // Auto-enqueue top voted track ~14s before track end for native 5s Spotify Crossfade
  useEffect(() => {
    const currentTrack = playback?.currentTrack;
    const topQueued = queuedItems[0];

    if (!playback?.isPlaying || !currentTrack || !topQueued?.trackUri) {
      return;
    }

    const remainingMs = playback.durationMs - playback.progressMs;
    const isInCrossfadeWindow =
      remainingMs <= AUTO_ENQUEUE_WINDOW_MS &&
      remainingMs >= MIN_REMAINING_FOR_ENQUEUE_MS;

    if (!isInCrossfadeWindow) {
      return;
    }

    const pairKey = `${currentTrack.externalTrackId}->${topQueued.id}`;
    if (enqueuedForCurrentTrackRef.current === pairKey) {
      return;
    }
    enqueuedForCurrentTrackRef.current = pairKey;

    void sendSpotifyPlayerCommand({
      action: "enqueue",
      trackUri: topQueued.trackUri,
      deviceId: activeDeviceId,
    })
      .then(() => {
        setAutoEnqueuedTrackId(topQueued.id);
      })
      .catch(() => {
        enqueuedForCurrentTrackRef.current = null;
      });
  }, [
    playback?.isPlaying,
    playback?.currentTrack,
    playback?.durationMs,
    playback?.progressMs,
    queuedItems,
    activeDeviceId,
  ]);

  const runCommand = async (
    action: () => Promise<void>,
    refreshAfterMs = 450
  ) => {
    setCommandError(null);
    try {
      await action();
      window.setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: ["host-spotify-player", roomId],
        });
      }, refreshAfterMs);
    } catch (err) {
      setCommandError(
        err instanceof Error
          ? err.message
          : "No pudimos controlar el reproductor."
      );
    }
  };

  const playQueueItemNow = async (item: QueueItem) => {
    if (!item.trackUri) {
      setCommandError("Esta canción no tiene URI de Spotify.");
      return;
    }
    await runCommand(async () => {
      await sendSpotifyPlayerCommand({
        action: "play",
        trackUri: item.trackUri as string,
        deviceId: activeDeviceId,
      });
      await hostMarkItemPlaying(roomId, item.id);
      void queryClient.invalidateQueries({ queryKey: ["room-queue", roomId] });
    });
  };

  const playNextWinningTrack = async () => {
    const topQueued = queuedItems[0];
    if (topQueued?.trackUri) {
      await playQueueItemNow(topQueued);
      return;
    }
    await runCommand(() =>
      sendSpotifyPlayerCommand({ action: "next", deviceId: activeDeviceId })
    );
  };

  return {
    playback,
    devices,
    activeDeviceId,
    setSelectedDeviceId,
    isLoadingPlayer: playerQuery.isLoading,
    playerError:
      commandError ??
      (playerQuery.error instanceof Error ? playerQuery.error.message : null),
    autoEnqueuedTrackId,
    togglePlayPause: () =>
      runCommand(() =>
        sendSpotifyPlayerCommand({
          action: playback?.isPlaying ? "pause" : "play",
          deviceId: activeDeviceId,
        })
      ),
    playPrevious: () =>
      runCommand(() =>
        sendSpotifyPlayerCommand({
          action: "previous",
          deviceId: activeDeviceId,
        })
      ),
    playNextWinningTrack,
    playQueueItemNow,
    seekTo: (positionMs: number) =>
      runCommand(() =>
        sendSpotifyPlayerCommand({
          action: "seek",
          positionMs,
          deviceId: activeDeviceId,
        })
      ),
    setVolume: (volumePercent: number) =>
      runCommand(
        () =>
          sendSpotifyPlayerCommand({
            action: "volume",
            volumePercent,
            deviceId: activeDeviceId,
          }),
        700
      ),
    transferDevice: (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      return runCommand(() =>
        sendSpotifyPlayerCommand({
          action: "transfer",
          deviceId,
          play: playback?.isPlaying ?? false,
        })
      );
    },
  };
};
