"use client";

import { Disc3, Music2 } from "lucide-react";
import type { RoomPlaybackSyncState } from "@/features/player/hooks/use-room-playback-sync";
import type { QueueItem } from "@/features/queue/types";
import { Card } from "@/shared/components/ui/card";
import { CardCoverBackdrop } from "@/shared/components/ui/card-cover-backdrop";
import { formatDurationMs } from "@/shared/lib/format";

interface NowPlayingCardProps {
  track: QueueItem | null;
  playbackSync?: RoomPlaybackSyncState;
  showCoverBackdrop?: boolean;
}

export const NowPlayingCard = ({
  track,
  playbackSync,
  showCoverBackdrop = false,
}: NowPlayingCardProps) => {
  if (!track) {
    return (
      <section
        aria-labelledby="now-playing-label"
        className="flex flex-col gap-gutter-xs"
      >
        <h2
          id="now-playing-label"
          className="text-xs font-semibold text-on-surface-variant"
        >
          Sonando en los altavoces
        </h2>
        <Card className="p-gutter-md flex items-center gap-gutter-md">
          <div className="w-14 h-14 rounded-md bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
            <Disc3
              className="w-7 h-7 text-on-surface-variant/70"
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0">
            <p className="font-headline text-sm font-semibold text-on-surface">
              Nada sonando todavía
            </p>
            <p className="text-xs text-on-surface-variant">
              Cuando el anfitrión inicie la reproducción, verás aquí la canción
              actual en vivo.
            </p>
          </div>
        </Card>
      </section>
    );
  }

  const isPlaying = playbackSync?.isPlaying ?? false;
  const durationMs = playbackSync?.durationMs || track.durationMs;
  const displayProgressMs = playbackSync?.displayProgressMs ?? 0;
  const remainingMs = playbackSync?.remainingMs ?? durationMs;
  const progressPercent = playbackSync?.progressPercent ?? 0;

  return (
    <section
      aria-labelledby="now-playing-label"
      className="flex flex-col gap-gutter-xs"
    >
      <div className="flex items-center justify-between">
        <h2
          id="now-playing-label"
          className="text-xs font-semibold text-on-surface-variant"
        >
          Sonando en los altavoces
        </h2>
        <span
          className={
            isPlaying
              ? "text-[11px] font-semibold text-room-accent"
              : "text-[11px] font-semibold text-on-surface-variant"
          }
        >
          {isPlaying ? "En reproducción" : "En pausa"}
        </span>
      </div>

      <Card className="relative overflow-hidden p-gutter-md flex flex-col gap-3 border-room-accent/50">
        {showCoverBackdrop ? (
          <CardCoverBackdrop coverUrl={track.coverUrl} />
        ) : null}

        <div className="relative z-10 flex items-center gap-gutter-md min-w-0">
          <div className="w-16 h-16 rounded-md overflow-hidden bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
            {track.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={track.coverUrl}
                alt={`Portada de ${track.title}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <Music2
                className="w-6 h-6 text-room-accent"
                aria-hidden="true"
              />
            )}
          </div>

          <div className="flex flex-col min-w-0 gap-0.5 flex-1">
            <h3 className="font-headline text-base font-semibold text-on-surface truncate">
              {track.title}
            </h3>
            <p className="text-xs text-on-surface-variant truncate">
              {track.artist}
            </p>
          </div>
        </div>

        {durationMs > 0 ? (
          <div className="relative z-10 flex flex-col gap-1">
            <div
              role="progressbar"
              aria-label="Progreso de la canción actual"
              aria-valuenow={Math.round(progressPercent)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-room-accent transition-[width] duration-200 ease-linear"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-[11px] font-semibold tabular-nums text-on-surface-variant">
              <span>{formatDurationMs(displayProgressMs)}</span>
              <span className="text-room-accent">
                -{formatDurationMs(remainingMs)}
              </span>
            </div>
          </div>
        ) : null}
      </Card>
    </section>
  );
};
