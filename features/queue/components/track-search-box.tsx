"use client";

import { useMemo, useState } from "react";
import {
  Loader2,
  Music2,
  Plus,
  Search,
  ThumbsUp,
  X,
} from "lucide-react";
import { useTrackSearch } from "@/features/queue/hooks/use-track-search";
import type { QueueItem } from "@/features/queue/types";
import { mergeQueueAndSpotifyResults } from "@/features/queue/utils/search-queue-match";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { GenreChipsBar } from "@/shared/components/ui/genre-chips-bar";
import { cn } from "@/shared/lib/cn";
import { formatDurationMs, formatVoteCount } from "@/shared/lib/format";
import {
  ROOM_MODE_GENRES,
  type GenreCategory,
  type GenreSubcategory,
  type NormalizedTrack,
  type RoomMode,
} from "@/shared/types/domain";

interface TrackSearchBoxProps {
  roomMode: RoomMode;
  isAcceptingRequests: boolean;
  isLimitReached: boolean;
  nowPlayingExternalId: string | null;
  queuedItems: QueueItem[];
  pendingTrackIds: Set<string>;
  onRequestTrack: (track: NormalizedTrack) => Promise<void>;
  onToggleVote: (queueItemId: string) => void;
  isSubmitting: boolean;
}

export const TrackSearchBox = ({
  roomMode,
  isAcceptingRequests,
  isLimitReached,
  nowPlayingExternalId,
  queuedItems,
  pendingTrackIds,
  onRequestTrack,
  onToggleVote,
  isSubmitting,
}: TrackSearchBoxProps) => {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);
  const [submittingTrackId, setSubmittingTrackId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const { data: tracks = [], isFetching, isDebouncing, error } = useTrackSearch(query);
  const categories = ROOM_MODE_GENRES[roomMode];
  const showResults = query.trim().length >= 2;
  const mergedResults = useMemo(
    () =>
      showResults
        ? mergeQueueAndSpotifyResults(query, queuedItems, tracks)
        : [],
    [showResults, query, queuedItems, tracks]
  );

  const handleCategoryClick = (category: GenreCategory) => {
    setFeedback(null);
    if (activeCategory === category.label) {
      setActiveCategory(null);
      setActiveSubcategory(null);
      setQuery("");
      return;
    }
    setActiveCategory(category.label);
    setActiveSubcategory(null);
    setQuery(category.query);
  };

  const handleSubcategoryClick = (sub: GenreSubcategory) => {
    setFeedback(null);
    if (activeSubcategory === sub.label) {
      setActiveSubcategory(null);
      const parent = categories.find((c) => c.label === activeCategory);
      setQuery(parent?.query ?? "");
      return;
    }
    setActiveSubcategory(sub.label);
    setQuery(sub.query);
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
      setActiveCategory(null);
      setActiveSubcategory(null);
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
      <h2
        id="search-section-label"
        className="font-headline text-base font-semibold text-on-surface"
      >
        Pedir canción en Spotify
      </h2>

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
              type="text"
              inputMode="search"
              aria-label="Buscar en Spotify para añadir a la cola"
              placeholder="Buscar canción o artista..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveCategory(null);
                setActiveSubcategory(null);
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
                  setActiveCategory(null);
                  setActiveSubcategory(null);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Categorías y subcategorías rápidas con scroll horizontal */}
          <GenreChipsBar
            categories={categories}
            activeCategoryLabel={activeCategory}
            activeSubcategoryLabel={activeSubcategory}
            onSelectCategory={handleCategoryClick}
            onSelectSubcategory={handleSubcategoryClick}
          />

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
                    ? mergedResults.length > 0
                      ? `${mergedResults.length} en cola • buscando más...`
                      : "Buscando en Spotify..."
                    : `${mergedResults.length} resultados`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveCategory(null);
                    setActiveSubcategory(null);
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

              {!isFetching && !isDebouncing && !error && mergedResults.length === 0 ? (
                <p className="text-xs text-on-surface-variant px-2 py-3 text-center">
                  No encontramos canciones para &ldquo;{query.trim()}&rdquo;.
                </p>
              ) : null}

              <ul className="flex flex-col gap-1.5 max-h-80 overflow-y-auto pr-0.5">
                {mergedResults.map(({ track, queuedMatch }) => {
                  const isNowPlaying =
                    nowPlayingExternalId === track.externalTrackId;
                  const isPending = pendingTrackIds.has(track.externalTrackId);
                  const isThisSubmitting =
                    isSubmitting && submittingTrackId === track.externalTrackId;

                  return (
                    <li
                      key={queuedMatch ? `q-${queuedMatch.id}` : track.externalTrackId}
                      className={cn(
                        "rounded-md bg-surface-container-low border p-2 flex items-center justify-between gap-2.5",
                        queuedMatch ? "border-room-accent/40" : "border-outline-variant"
                      )}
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
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm font-semibold text-on-surface truncate">
                              {track.title}
                            </span>
                            {queuedMatch ? (
                              <span className="shrink-0 text-[10px] font-semibold text-room-accent bg-room-accent-soft px-1.5 py-0.5 rounded">
                                En cola
                              </span>
                            ) : null}
                          </div>
                          <span className="text-xs text-on-surface-variant truncate">
                            {track.artist} •{" "}
                            <span className="font-mono tabular-nums">
                              {formatDurationMs(track.durationMs)}
                            </span>
                          </span>
                        </div>
                      </div>

                      {isNowPlaying ? (
                        <Badge variant="accent" withDot className="shrink-0">
                          Sonando
                        </Badge>
                      ) : queuedMatch ? (
                        <button
                          type="button"
                          onClick={() => onToggleVote(queuedMatch.id)}
                          aria-pressed={queuedMatch.hasVoted}
                          aria-label={
                            queuedMatch.hasVoted
                              ? `Quitar voto a ${track.title}`
                              : `Votar por ${track.title}`
                          }
                          className={cn(
                            "shrink-0 min-h-10 min-w-[68px] px-3 rounded-pill border inline-flex items-center justify-center gap-1.5 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer",
                            queuedMatch.hasVoted
                              ? "bg-room-accent text-room-on-accent border-room-accent"
                              : "bg-surface text-on-surface border-outline-variant hover:border-room-accent/60"
                          )}
                        >
                          <ThumbsUp
                            className={cn(
                              "w-3.5 h-3.5",
                              queuedMatch.hasVoted
                                ? "fill-current"
                                : "text-room-accent"
                            )}
                            aria-hidden="true"
                          />
                          <span>{formatVoteCount(queuedMatch.voteCount)}</span>
                        </button>
                      ) : isPending ? (
                        <Badge variant="neutral" className="shrink-0">
                          Pendiente
                        </Badge>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isLimitReached || isSubmitting}
                          onClick={() => handleRequest(track)}
                          className="shrink-0 min-h-10 px-3"
                        >
                          {isThisSubmitting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Plus className="w-4 h-4" />
                          )}
                          <span>Pedir</span>
                        </Button>
                      )}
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
