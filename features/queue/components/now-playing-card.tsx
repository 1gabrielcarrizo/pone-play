import { Disc3, Music2, User } from "lucide-react";
import type { QueueItem } from "@/features/queue/types";
import { Card } from "@/shared/components/ui/card";

interface NowPlayingCardProps {
  track: QueueItem | null;
}

export const NowPlayingCard = ({ track }: NowPlayingCardProps) => {
  if (!track) {
    return (
      <section aria-labelledby="now-playing-label" className="flex flex-col gap-gutter-xs">
        <h2
          id="now-playing-label"
          className="text-xs font-semibold text-on-surface-variant"
        >
          Sonando en los altavoces
        </h2>
        <Card className="p-gutter-md flex items-center gap-gutter-md">
          <div className="w-14 h-14 rounded-md bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
            <Disc3 className="w-7 h-7 text-on-surface-variant/70" aria-hidden="true" />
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

  return (
    <section aria-labelledby="now-playing-label" className="flex flex-col gap-gutter-xs">
      <div className="flex items-center justify-between">
        <h2
          id="now-playing-label"
          className="text-xs font-semibold text-on-surface-variant"
        >
          Sonando en los altavoces
        </h2>
        <span className="text-[11px] font-semibold text-room-accent">
          En reproducción
        </span>
      </div>

      <Card className="p-gutter-md flex items-center justify-between gap-gutter-md border-room-accent/50">
        <div className="flex items-center gap-gutter-md min-w-0">
          <div className="w-16 h-16 rounded-md overflow-hidden bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
            {track.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={track.coverUrl}
                alt={`Portada de ${track.title}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <Music2 className="w-6 h-6 text-room-accent" aria-hidden="true" />
            )}
          </div>

          <div className="flex flex-col min-w-0 gap-0.5">
            <h3 className="font-headline text-base font-semibold text-on-surface truncate">
              {track.title}
            </h3>
            <p className="text-xs text-on-surface-variant truncate">
              {track.artist}
            </p>
            {track.requestedByName ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-room-accent mt-0.5 truncate">
                <User className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Pedida por {track.requestedByName}</span>
              </span>
            ) : null}
          </div>
        </div>

        {/* Ecualizador animado (Stitch) */}
        <div
          aria-label="Audio reproduciéndose en vivo"
          className="flex items-end gap-1 h-6 px-1 shrink-0"
        >
          <span className="w-1 h-full rounded-full bg-room-accent eq-bar-1" />
          <span className="w-1 h-full rounded-full bg-room-accent eq-bar-2" />
          <span className="w-1 h-full rounded-full bg-room-accent eq-bar-3" />
          <span className="w-1 h-full rounded-full bg-room-accent eq-bar-4" />
        </div>
      </Card>
    </section>
  );
};
