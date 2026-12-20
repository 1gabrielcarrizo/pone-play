"use client";

import { useRef, useState } from "react";
import { Clock, Flame, Trash2 } from "lucide-react";
import type { QueueItem } from "@/features/queue/types";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { ScrollTopPill } from "@/shared/components/ui/scroll-top-pill";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { TrackCover } from "@/shared/components/ui/track-cover";
import { VoteButton } from "@/shared/components/ui/vote-button";
import { cn } from "@/shared/lib/cn";

interface CommunityQueueListProps {
  items: QueueItem[];
  pendingOwnItems: QueueItem[];
  guestId: string | null;
  isLoading: boolean;
  votingDisabled?: boolean;
  onToggleVote: (queueItemId: string) => void;
  onCancelOwnRequest: (queueItemId: string) => void;
  isCancelling: boolean;
}

export const CommunityQueueList = ({
  items,
  pendingOwnItems,
  guestId,
  isLoading,
  votingDisabled = false,
  onToggleVote,
  onCancelOwnRequest,
  isCancelling,
}: CommunityQueueListProps) => {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const listRef = useRef<HTMLOListElement | null>(null);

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
        <div className="relative">
          <ol
            ref={listRef}
            id="guest-queue-list"
            onScroll={(event) => {
              setShowScrollTop(event.currentTarget.scrollTop > 120);
            }}
            className="flex flex-col gap-2 max-h-[440px] overflow-y-auto pr-1 [overflow-anchor:none]"
          >
            {items.map((item, index) => {
              const isOwnRequest =
                Boolean(guestId) && item.requestedByGuestId === guestId;

              return (
                <li
                  key={item.id}
                  className={cn(
                    "rounded-lg bg-surface border p-3 flex items-center justify-between gap-2.5 transition-colors duration-120 shrink-0",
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

                    <TrackCover
                      src={item.coverUrl}
                      title={item.title}
                      size="lg"
                      className="bg-surface-container-low"
                    />

                    <div className="flex flex-col min-w-0">
                      <span className="font-headline text-sm font-semibold text-on-surface truncate">
                        {item.title}
                      </span>
                      <span className="text-xs text-on-surface-variant truncate">
                        {item.artist}
                      </span>
                      {isOwnRequest ? (
                        <button
                          type="button"
                          disabled={isCancelling}
                          onClick={() => onCancelOwnRequest(item.id)}
                          aria-label={`Cancelar pedido ${item.title} y recuperar cupo`}
                          className="mt-0.5 self-start inline-flex items-center gap-1 text-[11px] font-semibold text-error hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          <span>Cancelar mi pedido</span>
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <VoteButton
                    size="md"
                    disabled={votingDisabled}
                    hasVoted={item.hasVoted}
                    voteCount={item.voteCount}
                    trackTitle={item.title}
                    onClick={() => onToggleVote(item.id)}
                  />
                </li>
              );
            })}
          </ol>

          <ScrollTopPill
            visible={showScrollTop}
            onClick={() =>
              listRef.current?.scrollTo({ top: 0, behavior: "smooth" })
            }
          />
        </div>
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
