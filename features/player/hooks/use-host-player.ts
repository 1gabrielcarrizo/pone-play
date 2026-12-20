"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  HOST_VOLUME_STORAGE_KEY,
  useSpotifyWebSdk,
} from "@/features/player/hooks/use-spotify-web-sdk";
import {
  readStoredNumber,
  writeStoredPreference,
} from "@/shared/hooks/use-local-preference";
import {
  fetchSpotifyPlayerState,
  sendSpotifyPlayerCommand,
  type SpotifyPlayerResponse,
} from "@/features/player/services/spotify-player-client";
import { usePlayerStore } from "@/features/player/stores/player-store";
import type { PlaybackDevice } from "@/features/player/types";
import {
  hostAddTrackToQueue,
  hostMarkCurrentPlayed,
  hostMarkItemPlaying,
} from "@/features/queue/services/host-queue-client";
import type { QueueItem } from "@/features/queue/types";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";
import type { RealtimeChannel } from "@supabase/supabase-js";

const PLAYER_POLL_MS = 5_000;
const AUTO_ENQUEUE_WINDOW_MS = 22_000;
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
  const [autoEnqueuedTrackId, setAutoEnqueuedTrackId] = useState<string | null>(
    null
  );
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(
    undefined
  );
  const [lockedVolume, setLockedVolume] = useState<number | null>(null);

  const {
    webDeviceId,
    sdkStatus,
    sdkError,
    activateWebAudio,
    setWebVolume,
    seekWebPlayer,
    pauseWebPlayer,
    resumeWebPlayer,
  } = useSpotifyWebSdk(roomName);

  // Refs for stable continuous playback & volume lock timer
  const enqueuedForSourceTrackRef = useRef<string | null>(null);
  const lastSyncedExternalIdRef = useRef<string | null>(null);
  const volumeUnlockTimerRef = useRef<number | null>(null);
  const lastPlayingSnapshotRef = useRef<{
    externalTrackId: string;
    isPlaying: boolean;
    progressMs: number;
    durationMs: number;
  } | null>(null);
  const manualPauseUntilRef = useRef<number>(0);
  const autoAdvancingRef = useRef<boolean>(false);
  const broadcastChannelRef = useRef<RealtimeChannel | null>(null);
  const latestPlaybackRef = useRef<{
    trackId: string;
    progressMs: number;
    durationMs: number;
    isPlaying: boolean;
  } | null>(null);

  const playerQuery = useQuery({
    queryKey: ["host-spotify-player", roomId],
    queryFn: fetchSpotifyPlayerState,
    refetchInterval: PLAYER_POLL_MS,
    retry: 0,
  });

  const rawPlayback = playerQuery.data?.playback ?? null;

  // Apply locked volume cleanly so intermediate polls NEVER cause a bounce-back
  const playback = useMemo(() => {
    if (!rawPlayback) {
      return null;
    }
    if (lockedVolume !== null) {
      return { ...rawPlayback, volumePercent: lockedVolume };
    }
    return rawPlayback;
  }, [rawPlayback, lockedVolume]);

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
        isActive: !rawPlayback?.activeDevice,
        volumePercent:
          lockedVolume ?? readStoredNumber(HOST_VOLUME_STORAGE_KEY, 75, 0, 100),
      },
      ...apiDevices,
    ];
  }, [playerQuery.data?.devices, webDeviceId, rawPlayback?.activeDevice, lockedVolume]);

  const activeDeviceId =
    selectedDeviceId ??
    rawPlayback?.activeDevice?.id ??
    webDeviceId ??
    devices[0]?.id;

  const isUsingWebPlayer = Boolean(webDeviceId && activeDeviceId === webDeviceId);

  // Pick next distinct queued track (never pick the track currently playing while DB updates!)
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

  // Canal Realtime Broadcast para sincronizar barra de progreso y cuenta regresiva con la Vista TV
  useEffect(() => {
    if (!roomId) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`room-playback-${roomId}`)
      .on("broadcast", { event: "request_playback_sync" }, () => {
        const snapshot = latestPlaybackRef.current;
        if (!snapshot) return;
        void channel.send({
          type: "broadcast",
          event: "playback_sync",
          payload: { ...snapshot, sentAt: Date.now() },
        });
      })
      .subscribe();

    broadcastChannelRef.current = channel;

    return () => {
      broadcastChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [roomId]);

  useEffect(() => {
    const currentTrack = rawPlayback?.currentTrack;
    if (!currentTrack || !rawPlayback) {
      latestPlaybackRef.current = null;
      return;
    }

    const payload = {
      trackId: currentTrack.externalTrackId,
      progressMs: rawPlayback.progressMs,
      durationMs: rawPlayback.durationMs,
      isPlaying: rawPlayback.isPlaying,
    };
    latestPlaybackRef.current = payload;

    void broadcastChannelRef.current?.send({
      type: "broadcast",
      event: "playback_sync",
      payload: { ...payload, sentAt: Date.now() },
    });
  }, [
    rawPlayback?.currentTrack,
    rawPlayback?.progressMs,
    rawPlayback?.durationMs,
    rawPlayback?.isPlaying,
    rawPlayback,
  ]);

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

      // Reset enqueue guard so the newly started track can enqueue its successor
      enqueuedForSourceTrackRef.current = null;
      setAutoEnqueuedTrackId(null);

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

  // 1) Sync currently playing Spotify track into room DB so Guests & TV stay live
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
        // Non-blocking sync; retries on next track change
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

  // 2) Auto-enqueue next winning track 22s before track end (supports native Crossfade 0s–12s)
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
      .then(() => {
        setAutoEnqueuedTrackId(nextQueuedTrack.id);
      })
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

  // 3) Safety-net auto-advance: if Spotify stops at progress=0 after a track finishes,
  // automatically start the next track in our queue so playback NEVER stalls or loops!
  useEffect(() => {
    const prev = lastPlayingSnapshotRef.current;
    const currentTrack = rawPlayback?.currentTrack;

    if (rawPlayback && currentTrack) {
      const wasRecentlyPlaying = Boolean(prev?.isPlaying);
      const justStoppedAtStart =
        !rawPlayback.isPlaying &&
        rawPlayback.progressMs <= 1500 &&
        Date.now() > manualPauseUntilRef.current;

      if (wasRecentlyPlaying && justStoppedAtStart && !autoAdvancingRef.current) {
        if (nextQueuedTrack) {
          autoAdvancingRef.current = true;
          const nextToPlay = nextQueuedTrack;
          window.setTimeout(() => {
            void playQueueItemNow(nextToPlay).finally(() => {
              window.setTimeout(() => {
                autoAdvancingRef.current = false;
              }, 2500);
            });
          }, 0);
        } else {
          // Terminó la última canción y la cola está vacía: limpiar "Sonando ahora"
          void hostMarkCurrentPlayed(roomId).then(() => {
            void queryClient.invalidateQueries({
              queryKey: ["room-queue", roomId],
            });
            void broadcastChannelRef.current?.send({
              type: "broadcast",
              event: "playback_cleared",
              payload: {},
            });
          });
        }
      }

      lastPlayingSnapshotRef.current = {
        externalTrackId: currentTrack.externalTrackId,
        isPlaying: rawPlayback.isPlaying,
        progressMs: rawPlayback.progressMs,
        durationMs: rawPlayback.durationMs,
      };
    }
  }, [rawPlayback, nextQueuedTrack, playQueueItemNow, roomId, queryClient]);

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
      manualPauseUntilRef.current = Date.now() + 8_000;
      if (latestPlaybackRef.current) {
        const pausedSnap = { ...latestPlaybackRef.current, isPlaying: false };
        latestPlaybackRef.current = pausedSnap;
        void broadcastChannelRef.current?.send({
          type: "broadcast",
          event: "playback_sync",
          payload: { ...pausedSnap, sentAt: Date.now() },
        });
      }
      await runCommand(async () => {
        if (isUsingWebPlayer) {
          const handled = await pauseWebPlayer();
          if (handled) return;
        }
        await sendSpotifyPlayerCommand({
          action: "pause",
          deviceId: activeDeviceId,
        });
      });
      return;
    }

    // Si Spotify no tiene pista cargada pero el reproductor muestra la última canción, reproducir ESA canción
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

    // Si la pista anterior quedó detenida en 0s y ya no hay reproducción activa, pasar a la siguiente en cola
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
      if (isUsingWebPlayer) {
        const handled = await resumeWebPlayer();
        if (handled) return;
      }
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

    // Patch query cache immediately so the slider never snaps back
    queryClient.setQueryData<SpotifyPlayerResponse>(
      ["host-spotify-player", roomId],
      (prev) => {
        if (!prev?.playback) return prev;
        return {
          ...prev,
          playback: { ...prev.playback, volumePercent: safeVol },
        };
      }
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

  const notifyPlaybackCleared = useCallback(() => {
    latestPlaybackRef.current = null;
    void broadcastChannelRef.current?.send({
      type: "broadcast",
      event: "playback_cleared",
      payload: {},
    });
  }, []);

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
    seekTo: (positionMs: number) => {
      const safePos = Math.max(0, Math.round(positionMs));
      queryClient.setQueryData<SpotifyPlayerResponse>(
        ["host-spotify-player", roomId],
        (prev) => {
          if (!prev?.playback) return prev;
          return {
            ...prev,
            playback: { ...prev.playback, progressMs: safePos },
          };
        }
      );
      if (latestPlaybackRef.current) {
        const nextSnap = {
          ...latestPlaybackRef.current,
          progressMs: safePos,
        };
        latestPlaybackRef.current = nextSnap;
        void broadcastChannelRef.current?.send({
          type: "broadcast",
          event: "playback_sync",
          payload: { ...nextSnap, sentAt: Date.now() },
        });
      }
      return runCommand(async () => {
        if (isUsingWebPlayer) {
          const handled = await seekWebPlayer(safePos);
          if (handled) return;
        }
        await sendSpotifyPlayerCommand({
          action: "seek",
          positionMs: safePos,
          deviceId: activeDeviceId,
        });
      });
    },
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
