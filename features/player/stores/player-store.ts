"use client";

import { create } from "zustand";
import type { MusicProviderId, NormalizedTrack } from "@/shared/types/domain";
import type { PlaybackDevice, PlaybackState } from "@/features/player/types";

interface PlayerStoreState {
  provider: MusicProviderId;
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  volumePercent: number;
  currentTrack: NormalizedTrack | null;
  activeDevice: PlaybackDevice | null;
  lastSyncedAt: number | null;
  syncFromPlayback: (playback: PlaybackState | null) => void;
  setLocalVolume: (volumePercent: number) => void;
  setLocalPlaying: (isPlaying: boolean) => void;
  reset: () => void;
}

const INITIAL_PLAYER_STATE = {
  provider: "spotify" as MusicProviderId,
  isPlaying: false,
  progressMs: 0,
  durationMs: 0,
  volumePercent: 75,
  currentTrack: null as NormalizedTrack | null,
  activeDevice: null as PlaybackDevice | null,
  lastSyncedAt: null as number | null,
};

export const usePlayerStore = create<PlayerStoreState>((set) => ({
  ...INITIAL_PLAYER_STATE,
  syncFromPlayback: (playback) => {
    if (!playback) {
      set({
        isPlaying: false,
        currentTrack: null,
        activeDevice: null,
        lastSyncedAt: Date.now(),
      });
      return;
    }

    set({
      provider: playback.provider,
      isPlaying: playback.isPlaying,
      progressMs: playback.progressMs,
      durationMs: playback.durationMs,
      volumePercent: playback.volumePercent,
      currentTrack: playback.currentTrack,
      activeDevice: playback.activeDevice,
      lastSyncedAt: playback.updatedAt,
    });
  },
  setLocalVolume: (volumePercent) =>
    set({ volumePercent: Math.min(100, Math.max(0, Math.round(volumePercent))) }),
  setLocalPlaying: (isPlaying) => set({ isPlaying }),
  reset: () => set(INITIAL_PLAYER_STATE),
}));
