"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpDown,
  Check,
  Clock,
  Flame,
  History,
  Music2,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { QueueItem } from "@/features/queue/types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/cn";
import { formatVoteCount } from "@/shared/lib/format";

type QueueSortOption = "votes" | "newest" | "alpha-asc" | "alpha-desc";

interface HostQueueModerationProps {
  queuedItems: QueueItem[];
  pendingApprovalItems: QueueItem[];
  recentPlayedItems: QueueItem[];
  autoEnqueuedTrackId: string | null;
  isLoading: boolean;
  onPlayNow: (item: QueueItem) => void;
  onApprove: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  onRequeue: (itemId: string) => void;
}

export const HostQueueModeration = ({
  queuedItems,
  pendingApprovalItems,
  recentPlayedItems,
  autoEnqueuedTrackId,
  isLoading,
  onPlayNow,
  onApprove,
  onRemove,
  onRequeue,
}: HostQueueModerationProps) => {
  const [queueSort, setQueueSort] = useState<QueueSortOption>("votes");
  const topWinningId = queuedItems[0]?.id ?? null;

  const displayedQueue = useMemo(() => {
    const items = [...queuedItems];
    switch (queueSort) {
      case "newest":
        return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      case "alpha-asc":
        return items.sort((a, b) =>
          a.title.localeCompare(b.title, "es", { sensitivity: "base" })
        );
      case "alpha-desc":
        return items.sort((a, b) =>
          b.title.localeCompare(a.title, "es", { sensitivity: "base" })
        );
      case "votes":
      default:
        return items;
    }
  }, [queuedItems, queueSort]);

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Pendientes de aprobación manual */}
      {pendingApprovalItems.length > 0 ? (
        <Card tone="low" className="flex flex-col gap-gutter-sm border-solar-yellow/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-solar-yellow" aria-hidden="true" />
              <h2 className="font-headline text-base font-semibold text-on-surface">
                Pendientes de aprobación
              </h2>
            </div>
            <Badge variant="mono">{pendingApprovalItems.length}</Badge>
          </div>

          <ul className="flex flex-col gap-2">
            {pendingApprovalItems.map((item) => (
              <li
                key={item.id}
                className="rounded-md bg-surface border border-outline-variant p-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-on-surface truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-on-surface-variant truncate">
                    {item.artist}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onApprove(item.id)}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Aprobar</span>
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => onRemove(item.id)}
                    aria-label={`Rechazar ${item.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {/* Cola principal por votos */}
      <Card className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-room-accent" aria-hidden="true" />
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Cola de Canciones por Votos
            </h2>
            <Badge variant="mono">{queuedItems.length}</Badge>
          </div>

          {queuedItems.length > 1 ? (
            <div className="relative flex items-center">
              <ArrowUpDown
                className="w-3.5 h-3.5 text-room-accent absolute left-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <select
                aria-label="Ordenar vista de la cola"
                value={queueSort}
                onChange={(e) => setQueueSort(e.target.value as QueueSortOption)}
                className="h-8 rounded-md bg-surface-container-low border border-outline-variant pl-7 pr-2.5 text-xs font-semibold text-on-surface focus:outline-none focus:border-room-accent cursor-pointer"
              >
                <option value="votes" className="bg-surface">
                  Más votadas
                </option>
                <option value="newest" className="bg-surface">
                  Recién agregadas
                </option>
                <option value="alpha-asc" className="bg-surface">
                  Título (A → Z)
                </option>
                <option value="alpha-desc" className="bg-surface">
                  Título (Z → A)
                </option>
              </select>
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-16 w-full rounded-md" />
            <Skeleton className="h-16 w-full rounded-md" />
          </div>
        ) : null}

        {!isLoading && displayedQueue.length === 0 ? (
          <div className="py-8 text-center flex flex-col items-center gap-1.5">
            <span className="text-3xl leading-none" aria-hidden="true">
              🌝
            </span>
            <p className="font-headline text-base font-semibold text-on-surface">
              ¡La cola está vacía!
            </p>
            <p className="text-xs text-on-surface-variant max-w-sm">
              Busca temas arriba, carga una de tus playlists de Spotify o comparte
              el QR para que los invitados pidan canciones.
            </p>
          </div>
        ) : null}

        {!isLoading && displayedQueue.length > 0 ? (
          <ol className="flex flex-col gap-2">
            {displayedQueue.map((item, index) => {
              const isQueuedInSpotify = autoEnqueuedTrackId === item.id;
              const isTopWinner = item.id === topWinningId;
              return (
                <li
                  key={item.id}
                  className={cn(
                    "rounded-md bg-surface-container-low border p-2.5 flex items-center justify-between gap-2.5",
                    isTopWinner
                      ? "border-room-accent/60"
                      : "border-outline-variant"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "font-mono text-xs font-semibold tabular-nums w-6 text-center shrink-0",
                        isTopWinner ? "text-room-accent" : "text-on-surface-variant"
                      )}
                    >
                      #{index + 1}
                    </span>

                    <div className="w-11 h-11 rounded-sm overflow-hidden bg-surface border border-outline-variant flex items-center justify-center shrink-0">
                      {item.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.coverUrl}
                          alt={`Portada de ${item.title}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Music2 className="w-4 h-4 text-on-surface-variant" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-headline text-sm font-semibold text-on-surface truncate">
                          {item.title}
                        </p>
                        {isQueuedInSpotify ? (
                          <Badge variant="accent" className="text-[10px] px-2 py-0.5">
                            En Spotify
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-on-surface-variant truncate">
                        {item.artist}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge variant={isTopWinner ? "accent" : "mono"}>
                      {formatVoteCount(item.voteCount)}
                    </Badge>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onPlayNow(item)}
                      aria-label={`Reproducir de inmediato ${item.title}`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => onRemove(item.id)}
                      aria-label={`Eliminar ${item.title} de la cola`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : null}
      </Card>

      {/* Historial reciente / Reanudar */}
      {recentPlayedItems.length > 0 ? (
        <Card tone="low" className="flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              Reproducidas recientemente
            </h2>
          </div>
          <ul className="flex flex-col gap-1.5">
            {recentPlayedItems.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-outline-variant/60 last:border-0"
              >
                <span className="text-on-surface-variant truncate">
                  <strong className="text-on-surface">{item.title}</strong> —{" "}
                  {item.artist}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onRequeue(item.id)}
                  aria-label={`Volver a poner ${item.title} en cola`}
                >
                  <RotateCcw className="w-3.5 h-3.5 text-room-accent" />
                  <span>Repetir</span>
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
};
