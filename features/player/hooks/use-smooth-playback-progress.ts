"use client";

import { useEffect, useRef, useState } from "react";

interface UseSmoothPlaybackProgressOptions {
  trackId: string | null;
  serverProgressMs: number;
  durationMs: number;
  effectivePlaying: boolean;
  isPlayingFromServer: boolean;
  onCommitSeek: (positionMs: number) => void;
}

/**
 * Interpola el progreso de reproducción cada 200ms entre polls de Spotify (3s)
 * para que la barra y el contador avancen segundo a segundo sin saltos ni rebotes.
 */
export const useSmoothPlaybackProgress = ({
  trackId,
  serverProgressMs,
  durationMs,
  effectivePlaying,
  isPlayingFromServer,
  onCommitSeek,
}: UseSmoothPlaybackProgressOptions) => {
  const [displayProgressMs, setDisplayProgressMs] = useState<number>(0);
  const seekTimerRef = useRef<number | null>(null);
  const seekLockUntilRef = useRef<number>(0);
  const pauseLockUntilRef = useRef<number>(0);
  const anchorRef = useRef({
    trackId: null as string | null,
    baseMs: 0,
    anchoredAt: 0,
    isPlaying: false,
    durationMs: 0,
  });

  useEffect(() => {
    const now = Date.now();
    const prev = anchorRef.current;

    if (!trackId) {
      anchorRef.current = {
        trackId: null,
        baseMs: 0,
        anchoredAt: now,
        isPlaying: false,
        durationMs: 0,
      };
      return;
    }

    const trackChanged = prev.trackId !== trackId;

    if (now < seekLockUntilRef.current && !trackChanged) {
      anchorRef.current = {
        ...prev,
        isPlaying: effectivePlaying,
        durationMs,
      };
      return;
    }

    const predictedMs = prev.isPlaying
      ? Math.min(durationMs, prev.baseMs + Math.max(0, now - prev.anchoredAt))
      : prev.baseMs;

    if (trackChanged) {
      anchorRef.current = {
        trackId,
        baseMs: serverProgressMs,
        anchoredAt: now,
        isPlaying: effectivePlaying,
        durationMs,
      };
      return;
    }

    // Si se reinició explícitamente la pista a 0:00 (botón ⏮), saltar al instante a 0
    if (serverProgressMs === 0 && prev.baseMs > 2000 && !trackChanged) {
      pauseLockUntilRef.current = 0;
      anchorRef.current = {
        trackId,
        baseMs: 0,
        anchoredAt: now,
        isPlaying: effectivePlaying,
        durationMs,
      };
      return;
    }

    if (!effectivePlaying) {
      // Al pausar, congelamos exactamente donde estaba el reloj y protegemos 2.5s contra polls viejos
      if (prev.isPlaying) {
        pauseLockUntilRef.current = now + 2500;
        anchorRef.current = {
          trackId,
          baseMs: Math.max(0, Math.min(durationMs, predictedMs)),
          anchoredAt: now,
          isPlaying: false,
          durationMs,
        };
        return;
      }

      const nextFrozenMs =
        now < pauseLockUntilRef.current || isPlayingFromServer
          ? prev.baseMs
          : serverProgressMs;
      anchorRef.current = {
        trackId,
        baseMs: Math.max(0, Math.min(durationMs, nextFrozenMs)),
        anchoredAt: now,
        isPlaying: false,
        durationMs,
      };
      return;
    }

    // Al reanudar desde pausa, arrancamos exactamente desde el punto congelado sin saltar
    if (!prev.isPlaying) {
      pauseLockUntilRef.current = now + 2000;
      const resumeMs =
        now < pauseLockUntilRef.current ? prev.baseMs : serverProgressMs;
      anchorRef.current = {
        trackId,
        baseMs: Math.max(0, Math.min(durationMs, resumeMs)),
        anchoredAt: now,
        isPlaying: true,
        durationMs,
      };
      return;
    }

    if (now < pauseLockUntilRef.current) {
      anchorRef.current = {
        ...prev,
        isPlaying: true,
        durationMs,
      };
      return;
    }

    const driftMs = serverProgressMs - predictedMs;
    if (Math.abs(driftMs) > 1800) {
      anchorRef.current = {
        trackId,
        baseMs: serverProgressMs,
        anchoredAt: now,
        isPlaying: true,
        durationMs,
      };
    } else {
      anchorRef.current = {
        trackId,
        baseMs: Math.max(0, Math.min(durationMs, predictedMs + driftMs * 0.25)),
        anchoredAt: now,
        isPlaying: true,
        durationMs,
      };
    }
  }, [trackId, serverProgressMs, durationMs, effectivePlaying, isPlayingFromServer]);

  useEffect(() => {
    const tick = () => {
      const anchor = anchorRef.current;
      if (!anchor.trackId) {
        setDisplayProgressMs(0);
        return;
      }
      if (!anchor.isPlaying) {
        setDisplayProgressMs(Math.min(anchor.durationMs, anchor.baseMs));
        return;
      }
      const elapsed = Math.max(0, Date.now() - anchor.anchoredAt);
      setDisplayProgressMs(Math.min(anchor.durationMs, anchor.baseMs + elapsed));
    };

    const intervalId = window.setInterval(tick, 200);
    return () => window.clearInterval(intervalId);
  }, []);

  const handleInstantSeek = (nextPositionMs: number) => {
    const clamped = Math.max(0, Math.min(durationMs, Math.round(nextPositionMs)));
    const now = Date.now();
    seekLockUntilRef.current = now + 2500;
    anchorRef.current = {
      trackId,
      baseMs: clamped,
      anchoredAt: now,
      isPlaying: effectivePlaying,
      durationMs,
    };
    setDisplayProgressMs(clamped);

    if (seekTimerRef.current) {
      window.clearTimeout(seekTimerRef.current);
    }
    seekTimerRef.current = window.setTimeout(() => {
      onCommitSeek(clamped);
    }, 80);
  };

  return {
    displayProgressMs,
    handleInstantSeek,
  };
};
