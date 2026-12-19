import type { MusicProviderId, NormalizedTrack } from "@/shared/types/domain";

export interface PlaybackDevice {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  volumePercent: number | null;
}

export interface PlaybackState {
  provider: MusicProviderId;
  isPlaying: boolean;
  progressMs: number;
  durationMs: number;
  volumePercent: number;
  currentTrack: NormalizedTrack | null;
  activeDevice: PlaybackDevice | null;
  updatedAt: number;
}

export interface MusicProviderAdapter {
  readonly provider: MusicProviderId;
  searchTracks: (query: string, signal?: AbortSignal) => Promise<NormalizedTrack[]>;
  getPlaybackState: () => Promise<PlaybackState | null>;
  play: (trackUri?: string, deviceId?: string) => Promise<void>;
  pause: (deviceId?: string) => Promise<void>;
  next: (deviceId?: string) => Promise<void>;
  previous: (deviceId?: string) => Promise<void>;
  seek: (positionMs: number, deviceId?: string) => Promise<void>;
  setVolume: (volumePercent: number, deviceId?: string) => Promise<void>;
  enqueueTrack: (trackUri: string, deviceId?: string) => Promise<void>;
}
