"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  Clock,
  Flame,
  Play,
  Shuffle,
  Trash2,
} from "lucide-react";
import type { QueueItem } from "@/features/queue/types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { TrackCover } from "@/shared/components/ui/track-cover";
import { VoteButton } from "@/shared/components/ui/vote-button";
import { cn } from "@/shared/lib/cn";

interface HostQueueModerationProps {
  queuedItems: QueueItem[];
  pendingApprovalItems: QueueItem[];
  isLoading: boolean;
  onToggleVote: (itemId: string) => void;
  onShuffleQueue: () => void;
  onClearQueue: () => void;
  onPlayNow: (item: QueueItem) => void;
  onApprove: (itemId: string) => void;
  onRemove: (itemId: string) => void;
}

export const HostQueueModeration = ({
  queuedItems,
  pendingApprovalItems,
  isLoading,
  onToggleVote,
  onShuffleQueue,
  onClearQueue,
  onPlayNow,
  onApprove,
  onRemove,
}: HostQueueModerationProps) => {
  const [confirmingClear, setConfirmingClear] = useState(false);
  const listRef = useRef<HTMLOListElement | null>(null);
  const topWinningId = queuedItems[0]?.id ?? null;

  const handleJumpToTop = () => {
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
  };

  useEffect(() => {
    if (!confirmingClear) {
      return;
    }
    const timer = window.setTimeout(() => setConfirmingClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmingClear]);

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

      {/* Cola principal por votos (empates aleatorios) */}
      <Card className="flex flex-col gap-gutter-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-room-accent" aria-hidden="true" />
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Cola de Canciones por Votos
            </h2>
            <Badge variant="mono">{queuedItems.length}</Badge>
          </div>

          {queuedItems.length > 0 ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 w-full sm:w-auto">
              {queuedItems.length > 1 ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleJumpToTop}
                    aria-label="Ir al inicio de la cola para ver los más votados"
                    className="min-h-9 sm:min-h-8 px-2.5 text-xs w-full sm:w-auto"
                  >
                    <ArrowUp className="w-3.5 h-3.5 text-room-accent" aria-hidden="true" />
                    <span>Ir al Top</span>
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onShuffleQueue}
                    aria-label="Mezclar orden aleatorio de canciones empatadas"
                    className="min-h-9 sm:min-h-8 px-2.5 text-xs w-full sm:w-auto"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-room-accent" aria-hidden="true" />
                    <span>Mezclar</span>
                  </Button>
                </>
              ) : null}

              {confirmingClear ? (
                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setConfirmingClear(false);
                      onClearQueue();
                    }}
                    className="min-h-9 sm:min-h-8 px-2.5 text-xs flex-1 sm:flex-initial"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Confirmar borrar</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmingClear(false)}
                    className="min-h-9 sm:min-h-8 px-2 text-xs"
                  >
                    Cancelar
                  </Button>
                </div>
              ) : (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmingClear(true)}
                  aria-label="Eliminar todas las canciones en cola"
                  className="min-h-9 sm:min-h-8 px-2.5 text-xs w-full sm:w-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Eliminar todo</span>
                </Button>
              )}
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-16 w-full rounded-md" />
            <Skeleton className="h-16 w-full rounded-md" />
          </div>
        ) : null}

        {!isLoading && queuedItems.length === 0 ? (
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

        {!isLoading && queuedItems.length > 0 ? (
          <ol
            ref={listRef}
            className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto pr-1 [overflow-anchor:none]"
          >
            {queuedItems.map((item, index) => {
              const isTopWinner = item.id === topWinningId;
              return (
                <li
                  key={item.id}
                  className={cn(
                    "rounded-md bg-surface-container-low border p-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2",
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

                    <TrackCover src={item.coverUrl} title={item.title} size="md" />

                    <div className="min-w-0 flex-1">
                      <p className="font-headline text-sm font-semibold text-on-surface truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-on-surface-variant truncate">
                        {item.artist}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                    <VoteButton
                      hasVoted={item.hasVoted}
                      voteCount={item.voteCount}
                      trackTitle={item.title}
                      onClick={() => onToggleVote(item.id)}
                    />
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
    </div>
  );
};
