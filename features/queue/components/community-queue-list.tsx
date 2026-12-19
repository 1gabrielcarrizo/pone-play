"use client";

import { Clock, Flame, Music2, ThumbsUp, Trash2 } from "lucide-react";
import type { QueueItem } from "@/features/queue/types";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/cn";
import { formatVoteCount } from "@/shared/lib/format";

interface CommunityQueueListProps {
  items: QueueItem[];
  pendingOwnItems: QueueItem[];
  guestId: string | null;
  isLoading: boolean;
  onToggleVote: (queueItemId: string) => void;
  onCancelOwnRequest: (queueItemId: string) => void;
  isCancelling: boolean;
}

export const CommunityQueueList = ({
  items,
  pendingOwnItems,
  guestId,
  isLoading,
  onToggleVote,
  onCancelOwnRequest,
  isCancelling,
}: CommunityQueueListProps) => {
  return (
    <section aria-labelledby="community-queue-title" className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-room-accent" aria-hidden="true" />
          <h2
            id="community-queue-title"
            className="font-headline text-lg font-semibold text-on-surface"
          >
            Fila de Votación Comunitaria
          </h2>
        </div>
        <Badge variant="mono">{items.length}</Badge>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
        </div>
      ) : null}

      {!isLoading && items.length === 0 ? (
        <Card tone="low" className="py-8 text-center flex flex-col items-center gap-2">
          <span className="text-3xl leading-none" aria-hidden="true">
            🌝
          </span>
          <p className="font-headline text-base font-semibold text-on-surface">
            ¡La cola está vacía!
          </p>
          <p className="text-xs text-on-surface-variant max-w-xs">
            Busca tus canciones favoritas arriba y agrégalas a la cola para que
            suenen en la sala.
          </p>
        </Card>
      ) : null}

      {!isLoading && items.length > 0 ? (
        <ol id="guest-queue-list" className="flex flex-col gap-2">
          {items.map((item, index) => {
            const isOwnRequest =
              Boolean(guestId) && item.requestedByGuestId === guestId;

            return (
              <li
                key={item.id}
                className={cn(
                  "rounded-lg bg-surface border p-3 flex items-center justify-between gap-2.5 transition-colors duration-120",
                  index === 0
                    ? "border-room-accent/60"
                    : "border-outline-variant"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "font-mono text-xs font-semibold tabular-nums w-6 text-center shrink-0",
                      index === 0 ? "text-room-accent" : "text-on-surface-variant"
                    )}
                  >
                    #{index + 1}
                  </span>

                  <div className="w-12 h-12 rounded-md overflow-hidden bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
                    {item.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.coverUrl}
                        alt={`Portada de ${item.title}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Music2 className="w-5 h-5 text-on-surface-variant" />
                    )}
                  </div>

                  <div className="flex flex-col min-w-0">
                    <span className="font-headline text-sm font-semibold text-on-surface truncate">
                      {item.title}
                    </span>
                    <span className="text-xs text-on-surface-variant truncate">
                      {item.artist}
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      {item.requestedByName ? (
                        <span className="text-[11px] text-on-surface-variant truncate">
                          Por {item.requestedByName}
                        </span>
                      ) : null}
                      {isOwnRequest ? (
                        <button
                          type="button"
                          disabled={isCancelling}
                          onClick={() => onCancelOwnRequest(item.id)}
                          aria-label={`Cancelar pedido ${item.title} y recuperar cupo`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-error hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          <span>Cancelar</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Botón de voto grande en zona del pulgar (uso con una mano) */}
                <button
                  type="button"
                  onClick={() => onToggleVote(item.id)}
                  aria-pressed={item.hasVoted}
                  aria-label={`Votar por ${item.title}`}
                  className={cn(
                    "shrink-0 min-h-11 min-w-[68px] px-3 rounded-md flex items-center justify-center gap-1.5 font-mono text-sm font-semibold tabular-nums transition-all duration-120 cursor-pointer active:scale-95",
                    item.hasVoted
                      ? "bg-room-accent text-room-on-accent border border-transparent"
                      : "bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container"
                  )}
                >
                  <ThumbsUp
                    className={cn("w-4 h-4", item.hasVoted && "fill-current")}
                    aria-hidden="true"
                  />
                  <span>{formatVoteCount(item.voteCount)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}

      {/* Pedidos propios pendientes de aprobación manual */}
      {pendingOwnItems.length > 0 ? (
        <div className="flex flex-col gap-2 pt-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
            <Clock className="w-3.5 h-3.5 text-solar-yellow" aria-hidden="true" />
            <span>Tus pedidos esperando aprobación del anfitrión</span>
          </div>
          {pendingOwnItems.map((item) => (
            <div
              key={item.id}
              className="rounded-md bg-surface-container-low border border-outline-variant p-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-on-surface truncate">
                  {item.title}
                </p>
                <p className="text-[11px] text-on-surface-variant truncate">
                  {item.artist}
                </p>
              </div>
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => onCancelOwnRequest(item.id)}
                className="text-xs font-semibold text-error hover:underline shrink-0 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
};
