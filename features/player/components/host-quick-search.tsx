"use client";

import { useMemo, useState } from "react";
import {
  Loader2,
  Music2,
  Play,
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

interface HostQuickSearchProps {
  roomMode: RoomMode;
  nowPlayingExternalId: string | null;
  queuedItems: QueueItem[];
  onAddTrack: (track: NormalizedTrack) => Promise<void>;
  onPlayTrackNow: (track: NormalizedTrack) => Promise<void>;
  onPlayQueuedItemNow: (item: QueueItem) => void;
  onToggleVote: (queueItemId: string) => void;
}

export const HostQuickSearch = ({
  roomMode,
  nowPlayingExternalId,
  queuedItems,
  onAddTrack,
  onPlayTrackNow,
  onPlayQueuedItemNow,
  onToggleVote,
}: HostQuickSearchProps) => {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(null);
  const [busyTrackId, setBusyTrackId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: tracks = [], isFetching, isDebouncing } = useTrackSearch(query);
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
    if (activeSubcategory === sub.label) {
      setActiveSubcategory(null);
      const parent = categories.find((c) => c.label === activeCategory);
      setQuery(parent?.query ?? "");
      return;
    }
    setActiveSubcategory(sub.label);
    setQuery(sub.query);
  };

  const runTrackAction = async (
    track: NormalizedTrack,
    fn: (t: NormalizedTrack) => Promise<void>,
    successMsg: string
  ) => {
    setBusyTrackId(track.externalTrackId);
    setFeedback(null);
    try {
      await fn(track);
      setFeedback(successMsg);
      window.setTimeout(() => setFeedback(null), 2200);
    } finally {
      setBusyTrackId(null);
    }
  };

  return (
    <Card className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-base font-semibold text-on-surface">
          Búsqueda Rápida en Spotify
        </h2>
      </div>

      <div className="relative">
        <Search
          className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          inputMode="search"
          aria-label="Buscar canción o artista en Spotify"
          placeholder="Buscar canción o artista para agregar o sonar ya..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveCategory(null);
            setActiveSubcategory(null);
          }}
          className="w-full min-h-11 rounded-md bg-surface-container-low border border-outline-variant pl-10 pr-10 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-room-accent"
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
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      <GenreChipsBar
        categories={categories}
        activeCategoryLabel={activeCategory}
        activeSubcategoryLabel={activeSubcategory}
        onSelectCategory={handleCategoryClick}
        onSelectSubcategory={handleSubcategoryClick}
        compact
      />

      {feedback ? (
        <p role="status" className="text-xs font-semibold text-room-accent">
          {feedback}
        </p>
      ) : null}

      {showResults ? (
        <div className="flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
            <span>
              {isFetching || isDebouncing
                ? mergedResults.length > 0
                  ? `${mergedResults.length} en cola • buscando más en Spotify...`
                  : "Buscando en Spotify..."
                : `${mergedResults.length} resultados`}
            </span>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="hover:text-on-surface cursor-pointer"
            >
              Ocultar
            </button>
          </div>

          <ul className="flex flex-col gap-1.5 max-h-72 overflow-y-auto pr-1">
            {mergedResults.map(({ track, queuedMatch }) => {
              const isBusy = busyTrackId === track.externalTrackId;
              const isNowPlaying =
                nowPlayingExternalId === track.externalTrackId;

              return (
                <li
                  key={queuedMatch ? `q-${queuedMatch.id}` : track.externalTrackId}
                  className={cn(
                    "rounded-md bg-surface-container-low border p-2 flex items-center justify-between gap-2",
                    queuedMatch ? "border-room-accent/40" : "border-outline-variant"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-sm overflow-hidden bg-surface border border-outline-variant flex items-center justify-center shrink-0">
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
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-sm font-semibold text-on-surface truncate">
                          {track.title}
                        </p>
                        {queuedMatch ? (
                          <span className="shrink-0 text-[10px] font-semibold text-room-accent bg-room-accent-soft px-1.5 py-0.5 rounded">
                            En cola
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-on-surface-variant truncate">
                        {track.artist} •{" "}
                        <span className="font-mono tabular-nums">
                          {formatDurationMs(track.durationMs)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isNowPlaying ? (
                      <Badge variant="accent" withDot>
                        Sonando
                      </Badge>
                    ) : queuedMatch ? (
                      <>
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
                            "min-h-9 min-w-[60px] px-2.5 rounded-pill border inline-flex items-center justify-center gap-1.5 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer",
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
                        <Button
                          variant="primary"
                          size="sm"
                          aria-label={`Reproducir de inmediato ${track.title}`}
                          onClick={() => onPlayQueuedItemNow(queuedMatch)}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span className="hidden sm:inline">Ya</span>
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isBusy}
                          aria-label={`Reproducir de inmediato ${track.title}`}
                          onClick={() =>
                            runTrackAction(
                              track,
                              onPlayTrackNow,
                              `Reproduciendo "${track.title}" ahora.`
                            )
                          }
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                          <span className="hidden sm:inline">Ya</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          aria-label={`Sumar ${track.title} a la cola`}
                          onClick={() =>
                            runTrackAction(
                              track,
                              onAddTrack,
                              `"${track.title}" agregada arriba en la cola.`
                            )
                          }
                        >
                          <Plus className="w-3.5 h-3.5 text-room-accent" />
                          <span>Cola</span>
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </Card>
  );
};
