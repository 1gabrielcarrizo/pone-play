"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SpotifyWebPlayerInstance } from "@/features/player/adapters/spotify-sdk-types";
import { readStoredNumber } from "@/shared/hooks/use-local-preference";

const SPOTIFY_SDK_SCRIPT_ID = "spotify-web-playback-sdk";
const SPOTIFY_SDK_SRC = "https://sdk.scdn.co/spotify-player.js";
export const HOST_VOLUME_STORAGE_KEY = "poneplay_host_volume_v1";

export type WebSdkStatus = "loading" | "ready" | "error";

export interface WebSdkPlaybackUpdate {
  trackId: string | null;
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  trackChanged: boolean;
  justFinished: boolean;
}

const fetchEphemeralPlaybackToken = async (): Promise<string | null> => {
  try {
    const res = await fetch("/api/spotify/token", { cache: "no-store" });
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as { accessToken?: string };
    return data.accessToken ?? null;
  } catch {
    return null;
  }
};

export const useSpotifyWebSdk = (
  roomName: string,
  onWebStateChange?: (update: WebSdkPlaybackUpdate) => void
) => {
  const [webDeviceId, setWebDeviceId] = useState<string | null>(null);
  const [sdkStatus, setSdkStatus] = useState<WebSdkStatus>("loading");
  const [sdkError, setSdkError] = useState<string | null>(null);
  const playerRef = useRef<SpotifyWebPlayerInstance | null>(null);
  const onStateChangeRef = useRef(onWebStateChange);
  const lastTrackIdRef = useRef<string | null>(null);
  const wasPlayingRef = useRef<boolean>(false);

  useEffect(() => {
    onStateChangeRef.current = onWebStateChange;
  }, [onWebStateChange]);

  useEffect(() => {
    let isCancelled = false;

    const initPlayer = () => {
      if (isCancelled || !window.Spotify?.Player) {
        return;
      }

      const initialVol = readStoredNumber(HOST_VOLUME_STORAGE_KEY, 75, 0, 100);
      const player = new window.Spotify.Player({
        name: `PonePlay Web — ${roomName.slice(0, 28)}`,
        volume: initialVol / 100,
        getOAuthToken: (callback) => {
          void fetchEphemeralPlaybackToken().then((token) => {
            if (token) {
              callback(token);
            }
          });
        },
      });

      player.addListener("ready", ({ device_id }) => {
        if (isCancelled) return;
        setWebDeviceId(device_id);
        setSdkStatus("ready");
        setSdkError(null);
      });

      player.addListener("not_ready", () => {
        if (isCancelled) return;
        setWebDeviceId(null);
      });

      player.addListener("initialization_error", ({ message }) => {
        if (isCancelled) return;
        setSdkStatus("error");
        setSdkError(message || "No pudimos inicializar el reproductor web.");
      });

      player.addListener("authentication_error", () => {
        if (isCancelled) return;
        setSdkStatus("error");
        setSdkError(
          "Tu sesión de Spotify expiró o falta el permiso de reproducción web. Reconecta Spotify."
        );
      });

      player.addListener("account_error", () => {
        if (isCancelled) return;
        setSdkStatus("error");
        setSdkError(
          "El reproductor integrado requiere una cuenta de Spotify Premium."
        );
      });

      // Sincroniza cambios reales (Play/Pausa, fin de pista, cambio de tema) al instante desde el Web SDK
      player.addListener("player_state_changed", (state) => {
        if (isCancelled || !state) return;
        const currentId = state.track_window?.current_track?.id ?? null;
        const isPlayingNow = !state.paused;
        const trackChanged =
          Boolean(currentId) && currentId !== lastTrackIdRef.current;
        const playStateChanged = isPlayingNow !== wasPlayingRef.current;
        const justFinished =
          wasPlayingRef.current && state.paused && state.position === 0;

        lastTrackIdRef.current = currentId;
        wasPlayingRef.current = isPlayingNow;

        if (trackChanged || playStateChanged || justFinished) {
          onStateChangeRef.current?.({
            trackId: currentId,
            isPlaying: isPlayingNow,
            progressMs: state.position,
            durationMs: state.duration,
            trackChanged,
            justFinished,
          });
        }
      });

      playerRef.current = player;
      void player.connect();
    };

    if (window.Spotify?.Player) {
      initPlayer();
    } else {
      window.onSpotifyWebPlaybackSDKReady = initPlayer;

      if (!document.getElementById(SPOTIFY_SDK_SCRIPT_ID)) {
        const script = document.createElement("script");
        script.id = SPOTIFY_SDK_SCRIPT_ID;
        script.src = SPOTIFY_SDK_SRC;
        script.async = true;
        document.body.appendChild(script);
      }
    }

    return () => {
      isCancelled = true;
      if (playerRef.current) {
        playerRef.current.disconnect();
        playerRef.current = null;
      }
    };
  }, [roomName]);

  const activateWebAudio = useCallback(async () => {
    try {
      await playerRef.current?.activateElement?.();
    } catch {
      // Safe fallback when browser does not require explicit element activation
    }
  }, []);

  const setWebVolume = useCallback(async (volumePercent: number) => {
    try {
      const normalized = Math.min(1, Math.max(0, volumePercent / 100));
      await playerRef.current?.setVolume?.(normalized);
    } catch {
      // Fallback handled by Spotify Web API command
    }
  }, []);

  const seekWebPlayer = useCallback(async (positionMs: number): Promise<boolean> => {
    const player = playerRef.current;
    if (!player?.seek) {
      return false;
    }
    try {
      await player.seek(Math.max(0, Math.round(positionMs)));
      return true;
    } catch {
      return false;
    }
  }, []);

  const pauseWebPlayer = useCallback(async (): Promise<boolean> => {
    const player = playerRef.current;
    if (!player?.pause) {
      return false;
    }
    try {
      await player.pause();
      return true;
    } catch {
      return false;
    }
  }, []);

  const resumeWebPlayer = useCallback(async (): Promise<boolean> => {
    const player = playerRef.current;
    if (!player?.resume) {
      return false;
    }
    try {
      await player.activateElement?.();
      await player.resume();
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    webDeviceId,
    sdkStatus,
    sdkError,
    activateWebAudio,
    setWebVolume,
    seekWebPlayer,
    pauseWebPlayer,
    resumeWebPlayer,
  };
};
