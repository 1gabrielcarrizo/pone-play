"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useHostAutoQueue } from "@/features/player/hooks/use-host-auto-queue";
import { useHostPlaybackBroadcast } from "@/features/player/hooks/use-host-playback-broadcast";
import {
  HOST_VOLUME_STORAGE_KEY,
  useSpotifyWebSdk,
  type WebSdkPlaybackUpdate,
} from "@/features/player/hooks/use-spotify-web-sdk";
import {
  fetchSpotifyPlayerState,
  sendSpotifyPlayerCommand,
  type SpotifyPlayerResponse,
} from "@/features/player/services/spotify-player-client";
import { usePlayerStore } from "@/features/player/stores/player-store";
import type { PlaybackDevice } from "@/features/player/types";
import {
  hostAddTrackToQueue,
  hostMarkItemPlaying,
} from "@/features/queue/services/host-queue-client";
import type { RoomQueueSnapshot } from "@/features/queue/services/queue-client";
import type { QueueItem } from "@/features/queue/types";
import type { NormalizedTrack } from "@/shared/types/domain";
import {
  readStoredNumber,
  writeStoredPreference,
} from "@/shared/hooks/use-local-preference";

const PLAYER_POLL_MS = 5_000;
const VOLUME_LOCK_MS = 4_500;
const PLAYING_LOCK_MS = 2_500;
const RESTART_THRESHOLD_MS = 3_500;

interface UseHostPlayerOptions {
  roomId: string;
  roomName: string;
  nowPlayingDb: QueueItem | null;
  fallbackTrack: QueueItem | null;
  queuedItems: QueueItem[];
  recentPlayedItems: QueueItem[];
}

export const useHostPlayer = ({
  roomId,
  roomName,
  nowPlayingDb,
  fallbackTrack,
  queuedItems,
  recentPlayedItems,
}: UseHostPlayerOptions) => {
  const queryClient = useQueryClient();
  const syncFromPlayback = usePlayerStore((state) => state.syncFromPlayback);
  const [commandError, setCommandError] = useState<string | null>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(
    undefined
  );
  const [lockedVolume, setLockedVolume] = useState<number | null>(null);
  const [lockedPlaying, setLockedPlaying] = useState<boolean | null>(null);
  const volumeUnlockTimerRef = useRef<number | null>(null);
  const volumeApiTimerRef = useRef<number | null>(null);
  const playingUnlockTimerRef = useRef<number | null>(null);
  const desiredPlayingRef = useRef<boolean>(false);
  const forwardHistoryRef = useRef<QueueItem[]>([]);
  const resetAutoEnqueueRef = useRef<() => void>(() => {});
  const markManualPauseRef = useRef<(ms?: number) => void>(() => {});

  const handleWebStateChange = useCallback(
    (update: WebSdkPlaybackUpdate) => {
      // Actualiza progreso real al instante solo si coincide con la pista activa (evita contaminar un cambio recién iniciado)
      queryClient.setQueryData<SpotifyPlayerResponse>(
        ["host-spotify-player", roomId],
        (prev) => {
          if (!prev?.playback) return prev;
          const activeTrackId = prev.playback.currentTrack?.externalTrackId;
          if (
            update.trackId &&
            activeTrackId &&
            update.trackId !== activeTrackId
          ) {
            return prev;
          }
          return {
            ...prev,
            playback: {
              ...prev.playback,
              isPlaying: update.isPlaying,
              progressMs: update.progressMs,
              durationMs: update.durationMs || prev.playback.durationMs,
            },
          };
        }
      );

      if (update.trackChanged || update.justFinished) {
        void queryClient.invalidateQueries({
          queryKey: ["host-spotify-player", roomId],
        });
      }
    },
    [queryClient, roomId]
  );

  const {
    webDeviceId,
    sdkStatus,
    sdkError,
    activateWebAudio,
    setWebVolume,
    seekWebPlayer,
    pauseWebPlayer,
    resumeWebPlayer,
  } = useSpotifyWebSdk(roomName, handleWebStateChange);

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
    const nextVol = lockedVolume ?? rawPlayback.volumePercent;
    const nextPlaying = lockedPlaying ?? rawPlayback.isPlaying;
    if (
      nextVol !== rawPlayback.volumePercent ||
      nextPlaying !== rawPlayback.isPlaying
    ) {
      return {
        ...rawPlayback,
        volumePercent: nextVol,
        isPlaying: nextPlaying,
      };
    }
    return rawPlayback;
  }, [rawPlayback, lockedVolume, lockedPlaying]);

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
    desiredPlayingRef.current = Boolean(playback?.isPlaying);
  }, [playback, syncFromPlayback]);

  const { broadcastPatch, broadcastTrackStart, notifyPlaybackCleared } =
    useHostPlaybackBroadcast(roomId, rawPlayback);

  const lockPlayingState = useCallback(
    (nextPlaying: boolean) => {
      desiredPlayingRef.current = nextPlaying;
      setLockedPlaying(nextPlaying);
      if (playingUnlockTimerRef.current) {
        window.clearTimeout(playingUnlockTimerRef.current);
      }
      playingUnlockTimerRef.current = window.setTimeout(() => {
        setLockedPlaying(null);
      }, PLAYING_LOCK_MS);

      void queryClient.cancelQueries({
        queryKey: ["host-spotify-player", roomId],
      });
      queryClient.setQueryData<SpotifyPlayerResponse>(
        ["host-spotify-player", roomId],
        (prev) =>
          prev?.playback
            ? { ...prev, playback: { ...prev.playback, isPlaying: nextPlaying } }
            : prev
      );
      broadcastPatch({ isPlaying: nextPlaying });
    },
    [queryClient, roomId, broadcastPatch]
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

  const prepareOptimisticTrackSwitch = useCallback(
    (track: NormalizedTrack, removeQueueItemId?: string) => {
      resetAutoEnqueueRef.current();
      markManualPauseRef.current(4_000);

      // Libera bloqueo previo de Play/Pausa para que el reloj arranque recién cuando suene el audio real
      if (playingUnlockTimerRef.current) {
        window.clearTimeout(playingUnlockTimerRef.current);
      }
      setLockedPlaying(null);
      desiredPlayingRef.current = true;

      // Corta al instante (0ms) el audio anterior en PonePlay Web para no mezclar sonido viejo con portada nueva
      if (isUsingWebPlayer) {
        void pauseWebPlayer();
      }

      broadcastTrackStart({
        trackId: track.externalTrackId,
        title: track.title,
        artist: track.artist,
        coverUrl: track.coverUrl ?? null,
        progressMs: 0,
        durationMs: track.durationMs,
        isPlaying: false,
      });

      queryClient.setQueryData<SpotifyPlayerResponse>(
        ["host-spotify-player", roomId],
        (prev) => ({
          devices: prev?.devices ?? [],
          playback: {
            provider: track.provider,
            isPlaying: false,
            progressMs: 0,
            durationMs: track.durationMs,
            volumePercent:
              prev?.playback?.volumePercent ??
              lockedVolume ??
              readStoredNumber(HOST_VOLUME_STORAGE_KEY, 75, 0, 100),
            activeDevice: prev?.playback?.activeDevice ?? null,
            currentTrack: track,
            updatedAt: Date.now(),
          },
        })
      );

      if (removeQueueItemId) {
        queryClient.setQueriesData<RoomQueueSnapshot>(
          { queryKey: ["room-queue", roomId] },
          (prev) => {
            if (!prev) return prev;
            const target = prev.queued.find((q) => q.id === removeQueueItemId);
            return {
              ...prev,
              nowPlaying: target
                ? { ...target, status: "playing" }
                : prev.nowPlaying,
              queued: prev.queued.filter((q) => q.id !== removeQueueItemId),
            };
          }
        );
      }
    },
    [
      isUsingWebPlayer,
      pauseWebPlayer,
      broadcastTrackStart,
      queryClient,
      roomId,
      lockedVolume,
    ]
  );

  const playQueueItemNow = useCallback(
    async (
      item: QueueItem,
      options: { preserveForwardHistory?: boolean } = {}
    ) => {
      if (!item.trackUri) {
        setCommandError("Esta canción no tiene URI de Spotify.");
        return;
      }

      if (!options.preserveForwardHistory) {
        forwardHistoryRef.current = [];
      }

      const nextNormalized: NormalizedTrack = {
        provider: item.provider,
        externalTrackId: item.externalTrackId,
        title: item.title,
        artist: item.artist,
        coverUrl: item.coverUrl,
        durationMs: item.durationMs,
        bpm: item.bpm,
        uri: item.trackUri,
      };

      prepareOptimisticTrackSwitch(nextNormalized, item.id);

      await runCommand(async () => {
        await Promise.all([
          hostMarkItemPlaying(roomId, item.id),
          sendSpotifyPlayerCommand({
            action: "play",
            trackUri: item.trackUri as string,
            deviceId: activeDeviceId,
          }),
        ]);
        void queryClient.invalidateQueries({ queryKey: ["room-queue", roomId] });
      }, 650);
    },
    [roomId, activeDeviceId, queryClient, runCommand, prepareOptimisticTrackSwitch]
  );

  const playNormalizedTrackNow = useCallback(
    async (track: NormalizedTrack) => {
      if (!track.uri) {
        setCommandError("Esta canción no tiene URI de Spotify.");
        return;
      }

      forwardHistoryRef.current = [];
      prepareOptimisticTrackSwitch(track);

      // Ejecuta Spotify Play + guardado en Supabase en paralelo (ahorra ~300ms en el botón "Ya")
      await runCommand(async () => {
        await Promise.all([
          hostAddTrackToQueue(roomId, track, "playing"),
          sendSpotifyPlayerCommand({
            action: "play",
            trackUri: track.uri as string,
            deviceId: activeDeviceId,
          }),
        ]);
        void queryClient.invalidateQueries({ queryKey: ["room-queue", roomId] });
        void queryClient.invalidateQueries({
          queryKey: ["host-recent-played", roomId],
        });
      }, 650);
    },
    [roomId, activeDeviceId, queryClient, runCommand, prepareOptimisticTrackSwitch]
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
    markManualPauseRef.current = markManualPause;
  }, [resetAutoEnqueue, markManualPause]);

  const playNextWinningTrack = async () => {
    // Si veníamos de tocar ⏮ (Anterior), ⏭ vuelve primero a la canción de la que retrocedimos
    const forwardTrack = forwardHistoryRef.current.pop();
    if (forwardTrack) {
      await playQueueItemNow(forwardTrack, { preserveForwardHistory: true });
      return;
    }

    if (nextQueuedTrack) {
      await playQueueItemNow(nextQueuedTrack);
      return;
    }
    await runCommand(() =>
      sendSpotifyPlayerCommand({ action: "next", deviceId: activeDeviceId })
    );
  };

  const togglePlayPause = async () => {
    // Usa ref atómico para soportar doble clic ultra rápido (<16ms) sin desincronizar
    const currentlyPlaying = desiredPlayingRef.current;

    if (currentlyPlaying) {
      markManualPause();
      lockPlayingState(false);
      await runCommand(async () => {
        if (isUsingWebPlayer && (await pauseWebPlayer())) return;
        await sendSpotifyPlayerCommand({
          action: "pause",
          deviceId: activeDeviceId,
        });
      }, 900);
      return;
    }

    lockPlayingState(true);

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
    }, 900);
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

    // En PonePlay Web ajusta el audio local en 0ms mientras arrastrás el dedo
    if (isUsingWebPlayer) {
      void setWebVolume(safeVol);
    }

    // Debounce solo para la API REST remota de Spotify (evita saturar en arrastres)
    if (volumeApiTimerRef.current) {
      window.clearTimeout(volumeApiTimerRef.current);
    }
    volumeApiTimerRef.current = window.setTimeout(() => {
      void sendSpotifyPlayerCommand({
        action: "volume",
        volumePercent: safeVol,
        deviceId: activeDeviceId,
      }).catch((err) => {
        setCommandError(
          err instanceof Error ? err.message : "No pudimos ajustar el volumen."
        );
      });
    }, 180);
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

  const playPrevious = async (currentProgressMs?: number) => {
    const effectiveProgress = currentProgressMs ?? rawPlayback?.progressMs ?? 0;
    const currentExtId =
      rawPlayback?.currentTrack?.externalTrackId ??
      nowPlayingDb?.externalTrackId ??
      null;

    // Igual que Spotify: si pasaron >3.5s reinicia la canción actual; si ya está al principio, vuelve a la anterior del historial
    if (effectiveProgress > RESTART_THRESHOLD_MS) {
      await seekTo(0);
      return;
    }

    const previousTrack =
      recentPlayedItems.find(
        (item) =>
          Boolean(item.trackUri) && item.externalTrackId !== currentExtId
      ) ?? null;

    if (previousTrack) {
      // Guarda la pista actual en el historial hacia adelante para que ⏭ pueda volver a ella
      if (
        nowPlayingDb &&
        nowPlayingDb.trackUri &&
        nowPlayingDb.externalTrackId !== previousTrack.externalTrackId
      ) {
        forwardHistoryRef.current.push(nowPlayingDb);
      }
      await playQueueItemNow(previousTrack, { preserveForwardHistory: true });
      void queryClient.invalidateQueries({
        queryKey: ["host-recent-played", roomId],
      });
      return;
    }

    await seekTo(0);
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
    playPrevious,
    playNextWinningTrack,
    playQueueItemNow,
    playNormalizedTrackNow,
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
