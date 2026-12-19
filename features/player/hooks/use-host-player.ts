"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSpotifyWebSdk } from "@/features/player/hooks/use-spotify-web-sdk";
import {
  fetchSpotifyPlayerState,
  sendSpotifyPlayerCommand,
} from "@/features/player/services/spotify-player-client";
import { usePlayerStore } from "@/features/player/stores/player-store";
import type { PlaybackDevice } from "@/features/player/types";
import {
  hostAddTrackToQueue,
  hostMarkItemPlaying,
} from "@/features/queue/services/host-queue-client";
import type { QueueItem } from "@/features/queue/types";

const PLAYER_POLL_MS = 3_000;
// 20s window guarantees the winning track reaches Spotify before ANY crossfade (0s up to Spotify's 12s max)
const AUTO_ENQUEUE_WINDOW_MS = 20_000;
const MIN_REMAINING_FOR_ENQUEUE_MS = 2_000;

interface UseHostPlayerOptions {
  roomId: string;
  roomName: string;
  nowPlayingDb: QueueItem | null;
  queuedItems: QueueItem[];
}

export const useHostPlayer = ({
  roomId,
  roomName,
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

  const { webDeviceId, sdkStatus, sdkError, activateWebAudio } =
    useSpotifyWebSdk(roomName);

  const enqueuedForCurrentTrackRef = useRef<string | null>(null);
  const lastSyncedExternalIdRef = useRef<string | null>(null);

  const playerQuery = useQuery({
    queryKey: ["host-spotify-player", roomId],
    queryFn: fetchSpotifyPlayerState,
    refetchInterval: PLAYER_POLL_MS,
    retry: 0,
  });

  const playback = playerQuery.data?.playback ?? null;

  const devices: PlaybackDevice[] = useMemo(() => {
    const apiDevices = playerQuery.data?.devices ?? [];
    if (!webDeviceId) {
      return apiDevices;
    }

    const alreadyListed = apiDevices.some((d) => d.id === webDeviceId);
    if (alreadyListed) {
      return apiDevices;
    }

    return [
      {
        id: webDeviceId,
        name: "PonePlay Web (Este navegador)",
        type: "Computer",
        isActive: !playback?.activeDevice,
        volumePercent: 75,
      },
      ...apiDevices,
    ];
  }, [playerQuery.data?.devices, webDeviceId, playback?.activeDevice]);

  // Prefer explicit selection -> active Spotify Connect device -> embedded PonePlay Web SDK -> first available
  const activeDeviceId =
    selectedDeviceId ??
    playback?.activeDevice?.id ??
    webDeviceId ??
    devices[0]?.id;

  const isUsingWebPlayer = Boolean(webDeviceId && activeDeviceId === webDeviceId);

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

  // Auto-enqueue top voted track 20s before end so Spotify applies host's native crossfade (0s–12s)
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
    if (isUsingWebPlayer) {
      await activateWebAudio();
    }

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

  const togglePlayPause = async () => {
    if (playback?.isPlaying) {
      await runCommand(() =>
        sendSpotifyPlayerCommand({ action: "pause", deviceId: activeDeviceId })
      );
      return;
    }

    // If nothing is loaded in Spotify yet and there's a song in the queue, start it directly!
    if (!playback?.currentTrack && queuedItems[0]?.trackUri) {
      await playQueueItemNow(queuedItems[0]);
      return;
    }

    await runCommand(() =>
      sendSpotifyPlayerCommand({ action: "play", deviceId: activeDeviceId })
    );
  };

  return {
    playback,
    devices,
    activeDeviceId,
    setSelectedDeviceId,
    webSdkStatus: sdkStatus,
    isUsingWebPlayer,
    isLoadingPlayer: playerQuery.isLoading,
    playerError:
      commandError ??
      sdkError ??
      (playerQuery.error instanceof Error ? playerQuery.error.message : null),
    autoEnqueuedTrackId,
    togglePlayPause,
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
