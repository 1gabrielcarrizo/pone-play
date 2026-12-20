"use client";

import { useRef, useState } from "react";
import {
  Disc3,
  Globe,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Speaker,
  Volume2,
} from "lucide-react";
import { useSmoothPlaybackProgress } from "@/features/player/hooks/use-smooth-playback-progress";
import {
  HOST_VOLUME_STORAGE_KEY,
  type WebSdkStatus,
} from "@/features/player/hooks/use-spotify-web-sdk";
import type { PlaybackDevice, PlaybackState } from "@/features/player/types";
import type { QueueItem } from "@/features/queue/types";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { CardCoverBackdrop } from "@/shared/components/ui/card-cover-backdrop";
import { useLocalPreference } from "@/shared/hooks/use-local-preference";
import { formatDurationMs } from "@/shared/lib/format";

interface HostPlayerCardProps {
  playback: PlaybackState | null;
  fallbackTrack: QueueItem | null;
  showCoverBackdrop?: boolean;
  devices: PlaybackDevice[];
  activeDeviceId?: string;
  webSdkStatus: WebSdkStatus;
  isUsingWebPlayer: boolean;
  playerError: string | null;
  onTogglePlayPause: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSeek: (positionMs: number) => void;
  onVolumeChange: (volumePercent: number) => void;
  onSelectDevice: (deviceId: string) => void;
}

export const HostPlayerCard = ({
  playback,
  fallbackTrack,
  showCoverBackdrop = false,
  devices,
  activeDeviceId,
  webSdkStatus,
  isUsingWebPlayer,
  playerError,
  onTogglePlayPause,
  onPrevious,
  onNext,
  onSeek,
  onVolumeChange,
  onSelectDevice,
}: HostPlayerCardProps) => {
  const [savedVolumeStr] = useLocalPreference(HOST_VOLUME_STORAGE_KEY, "75");
  const savedVolume = Math.min(
    100,
    Math.max(0, Math.round(Number(savedVolumeStr) || 75))
  );
  const [optimisticVolume, setOptimisticVolume] = useState<number | null>(null);
  const [optimisticPlaying, setOptimisticPlaying] = useState<boolean | null>(null);
  const volumeTimerRef = useRef<number | null>(null);
  const volumeResetRef = useRef<number | null>(null);

  const track = playback?.currentTrack ?? fallbackTrack ?? null;
  const trackId = track?.externalTrackId ?? null;
  const durationMs = playback?.durationMs || fallbackTrack?.durationMs || 0;
  const serverProgressMs = playback?.progressMs ?? 0;
  const isPlayingFromServer = Boolean(playback?.isPlaying);
  const effectiveVolume =
    optimisticVolume ?? playback?.volumePercent ?? savedVolume;
  const effectivePlaying = optimisticPlaying ?? isPlayingFromServer;

  const { displayProgressMs, handleInstantSeek } = useSmoothPlaybackProgress({
    trackId,
    serverProgressMs,
    durationMs,
    effectivePlaying,
    isPlayingFromServer,
    onCommitSeek: onSeek,
  });

  const handleInstantVolume = (nextValue: number) => {
    setOptimisticVolume(nextValue);

    if (volumeTimerRef.current) {
      window.clearTimeout(volumeTimerRef.current);
    }
    volumeTimerRef.current = window.setTimeout(() => {
      onVolumeChange(nextValue);
    }, 150);

    if (volumeResetRef.current) {
      window.clearTimeout(volumeResetRef.current);
    }
    volumeResetRef.current = window.setTimeout(() => {
      setOptimisticVolume(null);
    }, 4200);
  };

  const handleInstantPlayPause = () => {
    setOptimisticPlaying(!effectivePlaying);
    onTogglePlayPause();
    window.setTimeout(() => setOptimisticPlaying(null), 1500);
  };

  return (
    <Card className="relative overflow-hidden flex flex-col gap-gutter-md">
      {showCoverBackdrop ? (
        <CardCoverBackdrop coverUrl={track?.coverUrl} />
      ) : null}

      <div className="relative z-10 flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="font-headline text-lg font-semibold text-on-surface">
            Reproductor Principal
          </h2>
        </div>

      {/* Selector de dispositivo (PonePlay Web integrado o app oficial Spotify Connect) */}
      <div className="flex items-center gap-2 rounded-md bg-surface-container-low border border-outline-variant px-3 py-2">
        {webSdkStatus === "loading" && devices.length === 0 ? (
          <Loader2
            className="w-4 h-4 text-room-accent animate-spin shrink-0"
            aria-hidden="true"
          />
        ) : isUsingWebPlayer ? (
          <Globe className="w-4 h-4 text-room-accent shrink-0" aria-hidden="true" />
        ) : (
          <Speaker className="w-4 h-4 text-room-accent shrink-0" aria-hidden="true" />
        )}

        <label htmlFor="spotify-device-select" className="sr-only">
          Dispositivo de reproducción Spotify
        </label>
        {devices.length > 0 ? (
          <select
            id="spotify-device-select"
            value={activeDeviceId ?? ""}
            onChange={(e) => onSelectDevice(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold text-on-surface focus:outline-none cursor-pointer"
          >
            {devices.map((device) => (
              <option
                key={device.id}
                value={device.id}
                className="bg-surface text-on-surface"
              >
                {device.name}
                {device.isActive ? " • Activo" : ""}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-xs text-on-surface-variant">
            {webSdkStatus === "loading"
              ? "Iniciando reproductor web integrado de Spotify..."
              : "Abre tu app oficial de Spotify o recarga para activar el reproductor web"}
          </span>
        )}
      </div>

      {/* Portada + Info de pista actual */}
      <div className="flex items-center gap-gutter-md">
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-md overflow-hidden bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
          {track?.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={track.coverUrl}
              alt={`Portada de ${track.title}`}
              className="w-full h-full object-cover"
            />
          ) : (
            <Disc3 className="w-9 h-9 text-on-surface-variant/60" aria-hidden="true" />
          )}
        </div>

        <div className="flex flex-col min-w-0 gap-1">
          <h3 className="font-headline text-xl font-bold text-on-surface truncate">
            {track ? track.title : "Listo para reproducir"}
          </h3>
          <p className="text-sm text-on-surface-variant truncate">
            {track
              ? track.artist
              : "Toca Play o elige cualquier tema de la cola o tus playlists"}
          </p>
        </div>
      </div>

      {/* Barra de progreso fluida */}
      <div className="flex flex-col gap-1">
        <input
          type="range"
          aria-label="Progreso de la canción"
          min={0}
          max={Math.max(1, durationMs)}
          value={Math.min(displayProgressMs, Math.max(1, durationMs))}
          disabled={!track}
          onChange={(e) => handleInstantSeek(Number(e.target.value))}
          className="w-full room-slider cursor-pointer disabled:opacity-40"
        />
        <div className="flex items-center justify-between font-mono text-xs text-on-surface-variant tabular-nums">
          <span>{formatDurationMs(displayProgressMs)}</span>
          <span>{formatDurationMs(durationMs)}</span>
        </div>
      </div>

      {/* Controles principales + Volumen */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex items-center justify-center gap-gutter-sm">
          <Button
            variant="icon"
            onClick={onPrevious}
            aria-label="Canción anterior"
          >
            <SkipBack className="w-5 h-5" aria-hidden="true" />
          </Button>
          <Button
            variant="primary"
            size="lg"
            onClick={handleInstantPlayPause}
            aria-label={effectivePlaying ? "Pausar" : "Reproducir"}
            className="min-w-14 h-12 rounded-full px-5 active:scale-95"
          >
            {effectivePlaying ? (
              <Pause className="w-5 h-5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            )}
          </Button>
          <Button
            variant="icon"
            onClick={onNext}
            aria-label="Siguiente canción ganadora"
          >
            <SkipForward className="w-5 h-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex items-center gap-2 flex-1 sm:max-w-[190px]">
          <Volume2 className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          <input
            type="range"
            aria-label="Volumen maestro"
            min={0}
            max={100}
            value={effectiveVolume}
            onChange={(e) => handleInstantVolume(Number(e.target.value))}
            className="w-full room-slider cursor-pointer"
          />
          <span className="font-mono text-xs text-on-surface-variant tabular-nums w-9 text-right">
            {effectiveVolume}%
          </span>
        </div>
      </div>

      {playerError ? (
        <p
          role="alert"
          className="text-xs rounded-md bg-error-container text-on-error-container px-3 py-2"
        >
          {playerError}
        </p>
      ) : null}
      </div>
    </Card>
  );
};
