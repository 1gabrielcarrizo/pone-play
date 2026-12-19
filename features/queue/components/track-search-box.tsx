"use client";

import { useState } from "react";
import {
  Check,
  Loader2,
  Music2,
  Plus,
  Search,
  User,
  X,
} from "lucide-react";
import { useTrackSearch } from "@/features/queue/hooks/use-track-search";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/cn";
import { formatDurationMs } from "@/shared/lib/format";
import {
  ROOM_MODE_CHIPS,
  type NormalizedTrack,
  type RoomMode,
} from "@/shared/types/domain";

interface TrackSearchBoxProps {
  roomMode: RoomMode;
  isAcceptingRequests: boolean;
  isLimitReached: boolean;
  existingTrackIds: Set<string>;
  guestName: string;
  onGuestNameChange: (name: string) => void;
  onRequestTrack: (track: NormalizedTrack) => Promise<void>;
  isSubmitting: boolean;
}

export const TrackSearchBox = ({
  roomMode,
  isAcceptingRequests,
  isLimitReached,
  existingTrackIds,
  guestName,
  onGuestNameChange,
  onRequestTrack,
  isSubmitting,
}: TrackSearchBoxProps) => {
  const [query, setQuery] = useState("");
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const [submittingTrackId, setSubmittingTrackId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const { data: tracks = [], isFetching, isDebouncing, error } = useTrackSearch(query);
  const chips = ROOM_MODE_CHIPS[roomMode];
  const showResults = query.trim().length >= 2;

  const handleChipClick = (chip: string) => {
    setFeedback(null);
    if (activeChip === chip) {
      setActiveChip(null);
      setQuery("");
      return;
    }
    setActiveChip(chip);
    setQuery(chip.split("/")[0]?.trim() ?? chip);
  };

  const handleRequest = async (track: NormalizedTrack) => {
    setFeedback(null);
    setSubmittingTrackId(track.externalTrackId);
    try {
      await onRequestTrack(track);
      setFeedback({
        type: "success",
        text: `"${track.title}" sumada a la cola.`,
      });
      setQuery("");
      setActiveChip(null);
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "No pudimos agregar la canción.",
      });
    } finally {
      setSubmittingTrackId(null);
    }
  };

  return (
    <section aria-labelledby="search-section-label" className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="search-section-label"
          className="font-headline text-base font-semibold text-on-surface"
        >
          Pedir canción en Spotify
        </h2>
        <div className="relative flex items-center max-w-[165px]">
          <User
            className="w-3.5 h-3.5 text-on-surface-variant absolute left-2.5 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Tu nombre o apodo (opcional)"
            placeholder="Tu nombre..."
            maxLength={32}
            value={guestName}
            onChange={(e) => onGuestNameChange(e.target.value)}
            className="w-full h-8 rounded-full bg-surface-container-low border border-outline-variant pl-7 pr-3 text-xs text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-room-accent"
          />
        </div>
      </div>

      {!isAcceptingRequests ? (
        <Card tone="low" className="p-gutter-md text-xs text-on-surface-variant">
          El anfitrión pausó temporalmente los pedidos nuevos. Todavía puedes
          votar por las canciones que ya están en la cola.
        </Card>
      ) : (
        <>
          <div className="relative">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="spotify-search-input"
              type="search"
              aria-label="Buscar en Spotify para añadir a la cola"
              placeholder="Buscar canción o artista..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveChip(null);
                if (feedback) setFeedback(null);
              }}
              className="w-full min-h-12 rounded-md bg-surface border border-outline-variant pl-10 pr-10 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-room-accent focus:ring-2 focus:ring-room-accent/25"
            />
            {query ? (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => {
                  setQuery("");
                  setActiveChip(null);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Chips rápidos adaptados al modo Fiesta / Gym */}
          <div
            aria-label="Filtros de género y energía"
            className="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar pb-0.5"
          >
            {chips.map((chip) => {
              const isSelected = activeChip === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  className={cn(
                    "shrink-0 min-h-9 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-120 cursor-pointer",
                    isSelected
                      ? "bg-room-accent text-room-on-accent"
                      : "bg-surface border border-outline-variant text-on-surface-variant hover:text-on-surface"
                  )}
                >
                  {chip}
                </button>
              );
            })}
          </div>

          {feedback ? (
            <p
              role={feedback.type === "error" ? "alert" : "status"}
              className={cn(
                "text-xs px-3 py-2 rounded-md",
                feedback.type === "error"
                  ? "bg-error-container text-on-error-container"
                  : "bg-room-accent-soft text-room-accent font-semibold"
              )}
            >
              {feedback.text}
            </p>
          ) : null}

          {showResults ? (
            <Card className="p-gutter-sm flex flex-col gap-1.5">
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-[11px] font-semibold text-on-surface-variant">
                  {isFetching || isDebouncing
                    ? "Buscando en Spotify..."
                    : `${tracks.length} resultados`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveChip(null);
                  }}
                  className="text-[11px] font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  Cerrar
                </button>
              </div>

              {error ? (
                <p role="alert" className="text-xs text-error px-2 py-2">
                  {error instanceof Error
                    ? error.message
                    : "Error al buscar canciones."}
                </p>
              ) : null}

              {!isFetching && !isDebouncing && !error && tracks.length === 0 ? (
                <p className="text-xs text-on-surface-variant px-2 py-3 text-center">
                  No encontramos canciones para &ldquo;{query.trim()}&rdquo;.
                </p>
              ) : null}

              <ul className="flex flex-col gap-1.5">
                {tracks.map((track) => {
                  const alreadyQueued = existingTrackIds.has(track.externalTrackId);
                  const isThisSubmitting =
                    isSubmitting && submittingTrackId === track.externalTrackId;

                  return (
                    <li
                      key={track.externalTrackId}
                      className="rounded-md bg-surface-container-low border border-outline-variant p-2 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-11 rounded-sm overflow-hidden bg-surface border border-outline-variant flex items-center justify-center shrink-0">
                          {track.coverUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={track.coverUrl}
                              alt={`Portada de ${track.title}`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Music2 className="w-4 h-4 text-on-surface-variant" />
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-sm font-semibold text-on-surface truncate">
                            {track.title}
                          </span>
                          <span className="text-xs text-on-surface-variant truncate">
                            {track.artist} •{" "}
                            <span className="font-mono tabular-nums">
                              {formatDurationMs(track.durationMs)}
                            </span>
                          </span>
                        </div>
                      </div>

                      <Button
                        variant={alreadyQueued ? "secondary" : "primary"}
                        size="sm"
                        disabled={alreadyQueued || isLimitReached || isSubmitting}
                        onClick={() => handleRequest(track)}
                        className="shrink-0 min-h-10 px-3"
                      >
                        {isThisSubmitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : alreadyQueued ? (
                          <Check className="w-4 h-4 text-room-accent" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                        <span>{alreadyQueued ? "En cola" : "Pedir"}</span>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}
        </>
      )}
    </section>
  );
};
