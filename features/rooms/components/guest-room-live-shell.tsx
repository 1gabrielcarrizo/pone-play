"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AudioLines,
  Dumbbell,
  Headphones,
  PartyPopper,
  WifiOff,
} from "lucide-react";
import { CommunityQueueList } from "@/features/queue/components/community-queue-list";
import { NowPlayingCard } from "@/features/queue/components/now-playing-card";
import { TrackSearchBox } from "@/features/queue/components/track-search-box";
import {
  useCancelRequestMutation,
  useRoomQueue,
  useSubmitRequestMutation,
  useToggleVoteMutation,
} from "@/features/queue/hooks/use-room-queue";
import { useGuestStore } from "@/features/queue/stores/guest-store";
import type { Room } from "@/features/rooms/types";
import {
  mapDbRoomToRoom,
  type DbRoomRow,
} from "@/features/rooms/utils/room-mapper";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { useOnlineStatus } from "@/shared/hooks/use-online-status";
import { buildRoomThemeStyle } from "@/shared/lib/room-theme";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";

interface GuestRoomLiveShellProps {
  initialRoom: Room;
}

export const GuestRoomLiveShell = ({
  initialRoom,
}: GuestRoomLiveShellProps) => {
  const [room, setRoom] = useState<Room>(initialRoom);
  const [roomReconnecting, setRoomReconnecting] = useState(false);
  const [voteError, setVoteError] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  const guestId = useGuestStore((state) => state.guestId);
  const guestName = useGuestStore((state) => state.guestName);
  const ensureGuestId = useGuestStore((state) => state.ensureGuestId);
  const setGuestName = useGuestStore((state) => state.setGuestName);

  useEffect(() => {
    ensureGuestId();
  }, [ensureGuestId]);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();

    const channel = supabase
      .channel(`room-live-${initialRoom.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "rooms",
          filter: `id=eq.${initialRoom.id}`,
        },
        (payload) => {
          const updatedRow = payload.new as DbRoomRow | undefined;
          if (!updatedRow?.id) {
            return;
          }
          setRoom(mapDbRoomToRoom(updatedRow));
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRoomReconnecting(false);
          return;
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRoomReconnecting(true);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [initialRoom.id]);

  const {
    data: queue,
    isLoading: isQueueLoading,
    isReconnecting: queueReconnecting,
  } = useRoomQueue(room.id, guestId);

  const toggleVote = useToggleVoteMutation(room.id, guestId);
  const submitRequest = useSubmitRequestMutation(room.id, guestId);
  const cancelRequest = useCancelRequestMutation(room.id, guestId);

  const queuedItems = useMemo(() => queue?.queued ?? [], [queue?.queued]);
  const pendingApprovalItems = useMemo(
    () => queue?.pendingApproval ?? [],
    [queue?.pendingApproval]
  );
  const nowPlaying = queue?.nowPlaying ?? null;

  const pendingOwnItems = useMemo(
    () =>
      pendingApprovalItems.filter(
        (item) => Boolean(guestId) && item.requestedByGuestId === guestId
      ),
    [pendingApprovalItems, guestId]
  );

  const activeOwnRequestCount = useMemo(() => {
    if (!guestId) {
      return 0;
    }
    const inQueued = queuedItems.filter(
      (item) => item.requestedByGuestId === guestId
    ).length;
    return inQueued + pendingOwnItems.length;
  }, [guestId, queuedItems, pendingOwnItems.length]);

  const existingTrackIds = useMemo(() => {
    const ids = new Set<string>();
    if (nowPlaying) ids.add(nowPlaying.externalTrackId);
    queuedItems.forEach((item) => ids.add(item.externalTrackId));
    pendingApprovalItems.forEach((item) => ids.add(item.externalTrackId));
    return ids;
  }, [nowPlaying, queuedItems, pendingApprovalItems]);

  const isLimitReached = activeOwnRequestCount >= room.maxRequestsPerGuest;
  const showReconnectBanner = !isOnline || roomReconnecting || queueReconnecting;

  if (!room.isLive) {
    return (
      <div className="min-h-screen w-full max-w-md mx-auto px-gutter-md py-gutter-xl flex items-center justify-center">
        <Card className="w-full flex flex-col items-center text-center gap-gutter-md">
          <div className="w-12 h-12 rounded-md bg-surface-container-low border border-outline-variant flex items-center justify-center">
            <Headphones className="w-6 h-6 text-on-surface-variant" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-xl font-semibold text-on-surface">
            Sala pausada por el anfitrión
          </h1>
          <p className="text-sm text-on-surface-variant">
            Esta pantalla se reactivará apenas el anfitrión reanude la sala.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center min-h-11 px-4 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container transition-colors"
          >
            Volver al inicio
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div
      style={buildRoomThemeStyle(room.accentColor, room.accentSecondary)}
      className="min-h-screen room-ambient-canvas text-on-surface"
    >
      <div className="w-full max-w-md mx-auto px-gutter-md pb-gutter-xl pt-gutter-sm flex flex-col gap-gutter-md">
        {/* 1. Barra Superior Fija con Identidad + Cupo de Pedidos */}
        <header className="sticky top-2 z-30 rounded-lg bg-surface/92 backdrop-blur border border-outline-variant px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-md overflow-hidden border border-outline-variant bg-surface-container-low flex items-center justify-center shrink-0">
              {room.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={room.logoUrl}
                  alt={`Logo de ${room.name}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <AudioLines className="w-5 h-5 text-room-accent" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-headline text-base font-semibold text-on-surface truncate">
                {room.name}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
                {room.mode === "gym" ? (
                  <Dumbbell className="w-3 h-3 text-room-accent" aria-hidden="true" />
                ) : (
                  <PartyPopper className="w-3 h-3 text-room-accent" aria-hidden="true" />
                )}
                <span>{room.mode === "gym" ? "Modo Gym" : "Modo Fiesta"}</span>
              </div>
            </div>
          </div>

          <Badge
            id="request-limit-label"
            variant={isLimitReached ? "error" : "mono"}
            className="shrink-0"
          >
            {activeOwnRequestCount}/{room.maxRequestsPerGuest} pedidos
          </Badge>
        </header>

        {showReconnectBanner ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-md bg-surface-container border border-outline-variant px-3 py-2 text-xs text-on-surface-variant"
          >
            <WifiOff className="w-3.5 h-3.5 text-solar-yellow" aria-hidden="true" />
            <span>Reconectando en tiempo real...</span>
          </div>
        ) : null}

        {/* 2. Canción Sonando Ahora */}
        <NowPlayingCard track={nowPlaying} />

        {/* 3. Buscador de Spotify + Chips rápidos */}
        <TrackSearchBox
          roomMode={room.mode}
          isAcceptingRequests={room.isAcceptingRequests}
          isLimitReached={isLimitReached}
          existingTrackIds={existingTrackIds}
          guestName={guestName}
          onGuestNameChange={setGuestName}
          isSubmitting={submitRequest.isPending}
          onRequestTrack={async (track) => {
            await submitRequest.mutateAsync({ track, guestName });
          }}
        />

        {voteError ? (
          <p
            role="alert"
            className="text-xs rounded-md bg-error-container text-on-error-container px-3 py-2"
          >
            {voteError}
          </p>
        ) : null}

        {/* 4. Fila de Votación Comunitaria */}
        <CommunityQueueList
          items={queuedItems}
          pendingOwnItems={pendingOwnItems}
          guestId={guestId}
          isLoading={isQueueLoading}
          isCancelling={cancelRequest.isPending}
          onToggleVote={(queueItemId) => {
            setVoteError(null);
            toggleVote.mutate(queueItemId, {
              onError: (err) => {
                setVoteError(
                  err instanceof Error
                    ? err.message
                    : "No pudimos registrar tu voto."
                );
              },
            });
          }}
          onCancelOwnRequest={(queueItemId) => {
            setVoteError(null);
            cancelRequest.mutate(queueItemId);
          }}
        />
      </div>
    </div>
  );
};
