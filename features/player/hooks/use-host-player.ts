"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useHostAutoQueue } from "@/features/player/hooks/use-host-auto-queue";
import { useHostPlaybackBroadcast } from "@/features/player/hooks/use-host-playback-broadcast";
import {
  HOST_VOLUME_STORAGE_KEY,
  useSpotifyWebSdk,
} from "@/features/player/hooks/use-spotify-web-sdk";
import {
  fetchSpotifyPlayerState,
  sendSpotifyPlayerCommand,
  type SpotifyPlayerResponse,
} from "@/features/player/services/spotify-player-client";
import { usePlayerStore } from "@/features/player/stores/player-store";
import type { PlaybackDevice } from "@/features/player/types";
import { hostMarkItemPlaying } from "@/features/queue/services/host-queue-client";
import type { QueueItem } from "@/features/queue/types";
import {
  readStoredNumber,
  writeStoredPreference,
} from "@/shared/hooks/use-local-preference";

const PLAYER_POLL_MS = 5_000;
const VOLUME_LOCK_MS = 4_500;

interface UseHostPlayerOptions {
  roomId: string;
  roomName: string;
  nowPlayingDb: QueueItem | null;
  fallbackTrack: QueueItem | null;
  queuedItems: QueueItem[];
}

export const useHostPlayer = ({
  roomId,
  roomName,
  nowPlayingDb,
  fallbackTrack,
  queuedItems,
}: UseHostPlayerOptions) => {
  const queryClient = useQueryClient();
  const syncFromPlayback = usePlayerStore((state) => state.syncFromPlayback);
  const [commandError, setCommandError] = useState<string | null>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(
    undefined
  );
  const [lockedVolume, setLockedVolume] = useState<number | null>(null);
  const volumeUnlockTimerRef = useRef<number | null>(null);
  const resetAutoEnqueueRef = useRef<() => void>(() => {});

  const handleWebStateTransition = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: ["host-spotify-player", roomId],
    });
  }, [queryClient, roomId]);

  const {
    webDeviceId,
    sdkStatus,
    sdkError,
    activateWebAudio,
    setWebVolume,
    seekWebPlayer,
    pauseWebPlayer,
    resumeWebPlayer,
  } = useSpotifyWebSdk(roomName, handleWebStateTransition);

  const playerQuery = useQuery({
    queryKey: ["host-spotify-player", roomId],
    queryFn: fetchSpotifyPlayerState,
    refetchInterval: PLAYER_POLL_MS,
    refetchIntervalInBackground: true,
    retry: 0,
  });

  const rawPlayback = playerQuery.data?.playback ?? null;

  const playback = useMemo(() => {
    if (!rawPlayback) return null;
    if (lockedVolume !== null) {
      return { ...rawPlayback, volumePercent: lockedVolume };
    }
    return rawPlayback;
  }, [rawPlayback, lockedVolume]);

  const devices: PlaybackDevice[] = useMemo(() => {
    const apiDevices = playerQuery.data?.devices ?? [];
    if (!webDeviceId || apiDevices.some((d) => d.id === webDeviceId)) {
      return apiDevices;
    }
    return [
      {
        id: webDeviceId,
        name: "PonePlay Web (Este navegador)",
        type: "Computer",
        isActive: !rawPlayback?.activeDevice,
        volumePercent:
          lockedVolume ?? readStoredNumber(HOST_VOLUME_STORAGE_KEY, 75, 0, 100),
      },
      ...apiDevices,
    ];
  }, [
    playerQuery.data?.devices,
    webDeviceId,
    rawPlayback?.activeDevice,
    lockedVolume,
  ]);

  const activeDeviceId =
    selectedDeviceId ??
    rawPlayback?.activeDevice?.id ??
    webDeviceId ??
    devices[0]?.id;

  const isUsingWebPlayer = Boolean(webDeviceId && activeDeviceId === webDeviceId);

  const nextQueuedTrack = useMemo(() => {
    const currentExtId = rawPlayback?.currentTrack?.externalTrackId;
    return (
      queuedItems.find(
        (item) =>
          Boolean(item.trackUri) && item.externalTrackId !== currentExtId
      ) ?? null
    );
  }, [queuedItems, rawPlayback?.currentTrack?.externalTrackId]);

  useEffect(() => {
    syncFromPlayback(playback);
  }, [playback, syncFromPlayback]);

  const { broadcastPatch, notifyPlaybackCleared } = useHostPlaybackBroadcast(
    roomId,
    rawPlayback
  );

  const runCommand = useCallback(
    async (action: () => Promise<void>, refreshAfterMs = 450) => {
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
    },
    [isUsingWebPlayer, activateWebAudio, queryClient, roomId]
  );

  const playQueueItemNow = useCallback(
    async (item: QueueItem) => {
      if (!item.trackUri) {
        setCommandError("Esta canción no tiene URI de Spotify.");
        return;
      }

      resetAutoEnqueueRef.current();

      await runCommand(async () => {
        await hostMarkItemPlaying(roomId, item.id);
        void queryClient.invalidateQueries({ queryKey: ["room-queue", roomId] });

        await sendSpotifyPlayerCommand({
          action: "play",
          trackUri: item.trackUri as string,
          deviceId: activeDeviceId,
        });
      });
    },
    [roomId, activeDeviceId, queryClient, runCommand]
  );

  const { autoEnqueuedTrackId, resetAutoEnqueue, markManualPause, markManualSeek } =
    useHostAutoQueue({
      roomId,
      rawPlayback,
      nowPlayingDb,
      queuedItems,
      nextQueuedTrack,
      activeDeviceId,
      onPlayQueueItemNow: playQueueItemNow,
      onPlaybackCleared: notifyPlaybackCleared,
    });

  useEffect(() => {
    resetAutoEnqueueRef.current = resetAutoEnqueue;
  }, [resetAutoEnqueue]);

  const playNextWinningTrack = async () => {
    if (nextQueuedTrack) {
      await playQueueItemNow(nextQueuedTrack);
      return;
    }
    await runCommand(() =>
      sendSpotifyPlayerCommand({ action: "next", deviceId: activeDeviceId })
    );
  };

  const togglePlayPause = async () => {
    if (rawPlayback?.isPlaying) {
      markManualPause();
      broadcastPatch({ isPlaying: false });
      await runCommand(async () => {
        if (isUsingWebPlayer && (await pauseWebPlayer())) return;
        await sendSpotifyPlayerCommand({
          action: "pause",
          deviceId: activeDeviceId,
        });
      });
      return;
    }

    if (!rawPlayback?.currentTrack) {
      if (fallbackTrack?.trackUri) {
        await playQueueItemNow(fallbackTrack);
        return;
      }
      if (nextQueuedTrack) {
        await playQueueItemNow(nextQueuedTrack);
        return;
      }
    }

    if (
      rawPlayback?.currentTrack &&
      rawPlayback.progressMs <= 1000 &&
      nextQueuedTrack &&
      rawPlayback.currentTrack.externalTrackId !== fallbackTrack?.externalTrackId
    ) {
      await playQueueItemNow(nextQueuedTrack);
      return;
    }

    await runCommand(async () => {
      if (isUsingWebPlayer && (await resumeWebPlayer())) return;
      await sendSpotifyPlayerCommand({
        action: "play",
        deviceId: activeDeviceId,
      });
    });
  };

  const setVolume = (volumePercent: number) => {
    const safeVol = Math.min(100, Math.max(0, Math.round(volumePercent)));
    writeStoredPreference(HOST_VOLUME_STORAGE_KEY, String(safeVol));
    setLockedVolume(safeVol);

    if (volumeUnlockTimerRef.current) {
      window.clearTimeout(volumeUnlockTimerRef.current);
    }
    volumeUnlockTimerRef.current = window.setTimeout(() => {
      setLockedVolume(null);
    }, VOLUME_LOCK_MS);

    queryClient.setQueryData<SpotifyPlayerResponse>(
      ["host-spotify-player", roomId],
      (prev) =>
        prev?.playback
          ? { ...prev, playback: { ...prev.playback, volumePercent: safeVol } }
          : prev
    );

    if (isUsingWebPlayer) {
      void setWebVolume(safeVol);
    }

    void sendSpotifyPlayerCommand({
      action: "volume",
      volumePercent: safeVol,
      deviceId: activeDeviceId,
    }).catch((err) => {
      setCommandError(
        err instanceof Error ? err.message : "No pudimos ajustar el volumen."
      );
    });
  };

  const seekTo = (positionMs: number) => {
    const safePos = Math.max(0, Math.round(positionMs));
    markManualSeek();
    queryClient.setQueryData<SpotifyPlayerResponse>(
      ["host-spotify-player", roomId],
      (prev) =>
        prev?.playback
          ? { ...prev, playback: { ...prev.playback, progressMs: safePos } }
          : prev
    );
    broadcastPatch({ progressMs: safePos });
    return runCommand(async () => {
      if (isUsingWebPlayer && (await seekWebPlayer(safePos))) return;
      await sendSpotifyPlayerCommand({
        action: "seek",
        positionMs: safePos,
        deviceId: activeDeviceId,
      });
    });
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
    notifyPlaybackCleared,
    playPrevious: () =>
      runCommand(() =>
        sendSpotifyPlayerCommand({
          action: "previous",
          deviceId: activeDeviceId,
        })
      ),
    playNextWinningTrack,
    playQueueItemNow,
    seekTo,
    setVolume,
    transferDevice: (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      return runCommand(() =>
        sendSpotifyPlayerCommand({
          action: "transfer",
          deviceId,
          play: rawPlayback?.isPlaying ?? false,
        })
      );
    },
  };
};
