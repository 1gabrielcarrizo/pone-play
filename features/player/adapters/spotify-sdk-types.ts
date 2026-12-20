export interface SpotifyWebPlayerOptions {
  name: string;
  getOAuthToken: (cb: (token: string) => void) => void;
  volume?: number;
}

export interface SpotifyWebPlayerReadyEvent {
  device_id: string;
}

export interface SpotifyWebPlayerErrorEvent {
  message: string;
}

export interface SpotifyWebPlayerInstance {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  activateElement?: () => Promise<void>;
  setVolume?: (volume: number) => Promise<void>;
  seek?: (positionMs: number) => Promise<void>;
  pause?: () => Promise<void>;
  resume?: () => Promise<void>;
  addListener: (
    event: string,
    cb: (payload: SpotifyWebPlayerReadyEvent & SpotifyWebPlayerErrorEvent) => void
  ) => void;
  removeListener: (event: string) => void;
}

export interface SpotifySdkNamespace {
  Player: new (options: SpotifyWebPlayerOptions) => SpotifyWebPlayerInstance;
}

declare global {
  interface Window {
    Spotify?: SpotifySdkNamespace;
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}
