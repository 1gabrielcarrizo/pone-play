"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AudioLines,
  Dumbbell,
  Headphones,
  MapPin,
  PartyPopper,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { useRoomPlaybackSync } from "@/features/player/hooks/use-room-playback-sync";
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
import { useGuestGeofence } from "@/features/rooms/hooks/use-guest-geofence";
import type { Room } from "@/features/rooms/types";
import {
  mapDbRoomToRoom,
  type DbRoomRow,
} from "@/features/rooms/utils/room-mapper";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { SiteFooter } from "@/shared/components/ui/site-footer";
import { useCoverPalette } from "@/shared/hooks/use-cover-palette";
import { useOnlineStatus } from "@/shared/hooks/use-online-status";
import { formatDistanceMeters } from "@/shared/lib/geo";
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
  const ensureGuestId = useGuestStore((state) => state.ensureGuestId);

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

  const geofence = useGuestGeofence(room);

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
  const playbackSync = useRoomPlaybackSync(room.id, nowPlaying);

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

  const pendingTrackIds = useMemo(
    () => new Set(pendingApprovalItems.map((item) => item.externalTrackId)),
    [pendingApprovalItems]
  );

  const handleToggleVote = (queueItemId: string) => {
    setVoteError(null);
    toggleVote.mutate(queueItemId, {
      onError: (err) => {
        setVoteError(
          err instanceof Error ? err.message : "No pudimos registrar tu voto."
        );
      },
    });
  };

  const hasRequestLimit = room.maxRequestsPerGuest > 0;
  const isLimitReached =
    hasRequestLimit && activeOwnRequestCount >= room.maxRequestsPerGuest;
  const showReconnectBanner = !isOnline || roomReconnecting || queueReconnecting;

  const isDynamicTheme = room.themePreset === "dynamic";
  const activeGuestTrack = playbackSync.activeTrack;
  const coverPalette = useCoverPalette(
    activeGuestTrack?.coverUrl,
    isDynamicTheme,
    queuedItems[0]?.coverUrl
  );
  const activeAccent = coverPalette?.primary ?? room.accentColor;
  const activeSecondary = coverPalette?.secondary ?? room.accentSecondary;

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
      style={buildRoomThemeStyle(activeAccent, activeSecondary)}
      className="min-h-screen room-ambient-canvas text-on-surface flex flex-col"
    >
      <div className="w-full max-w-md mx-auto px-gutter-md pb-gutter-lg pt-gutter-sm flex flex-col gap-gutter-md flex-1">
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

          {hasRequestLimit ? (
            <Badge
              id="request-limit-label"
              variant={isLimitReached ? "error" : "mono"}
              className="shrink-0"
            >
              {activeOwnRequestCount}/{room.maxRequestsPerGuest} pedidos
            </Badge>
          ) : (
            <Badge variant="accent" withDot className="shrink-0">
              En Vivo
            </Badge>
          )}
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

        {/* Banner de rango GPS cuando el anfitrión activó límite por distancia */}
        {geofence.status !== "disabled" ? (
          <div
            role="status"
            className={`rounded-md border px-3 py-2 text-xs flex items-center justify-between gap-2 ${
              geofence.status === "allowed"
                ? "bg-room-accent-soft border-room-accent/40 text-room-accent"
                : "bg-error-container border-error/40 text-on-error-container"
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {geofence.status === "checking" && "Verificando distancia al lugar..."}
                {geofence.status === "allowed" &&
                  `En rango (${formatDistanceMeters(geofence.distanceMeters ?? 0)} / ${formatDistanceMeters(room.geofenceRadiusMeters)})`}
                {geofence.status === "out_of_range" &&
                  `Estás a ${formatDistanceMeters(geofence.distanceMeters ?? 0)} (máx. ${formatDistanceMeters(room.geofenceRadiusMeters)})`}
                {geofence.status === "denied" &&
                  "Activa el GPS para pedir o votar en esta sala"}
              </span>
            </span>
            {geofence.status !== "allowed" ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={geofence.recheckLocation}
                className="min-h-7 px-2 py-1 text-[11px] shrink-0"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Reintentar</span>
              </Button>
            ) : null}
          </div>
        ) : null}

        {/* 2. Canción Sonando Ahora con barra y tiempo restante sincronizados */}
        <NowPlayingCard
          track={activeGuestTrack}
          playbackSync={playbackSync}
          showCoverBackdrop={isDynamicTheme}
        />

        {/* 3. Buscador de Spotify + Chips rápidos */}
        {geofence.isBlockedByDistance ? (
          <Card tone="low" className="p-gutter-md text-xs text-on-surface-variant text-center">
            Acércate dentro del rango de{" "}
            <strong className="text-on-surface font-mono tabular-nums">
              {formatDistanceMeters(room.geofenceRadiusMeters)}
            </strong>{" "}
            de la sala para poder pedir y votar canciones.
          </Card>
        ) : (
          <TrackSearchBox
            roomMode={room.mode}
            isAcceptingRequests={room.isAcceptingRequests}
            isLimitReached={isLimitReached}
            nowPlayingExternalId={nowPlaying?.externalTrackId ?? null}
            queuedItems={queuedItems}
            pendingTrackIds={pendingTrackIds}
            isSubmitting={submitRequest.isPending}
            onRequestTrack={async (track) => {
              await submitRequest.mutateAsync({ track, guestName: "" });
            }}
            onToggleVote={handleToggleVote}
          />
        )}

        {voteError ? (
          <p
            role="alert"
            className="text-xs rounded-md bg-error-container text-on-error-container px-3 py-2"
          >
            {voteError}
          </p>
        ) : null}

        {/* 4. Fila de Votación Comunitaria (scrolleable y anónima) */}
        <CommunityQueueList
          items={queuedItems}
          pendingOwnItems={pendingOwnItems}
          guestId={guestId}
          isLoading={isQueueLoading}
          votingDisabled={geofence.isBlockedByDistance}
          isCancelling={cancelRequest.isPending}
          onToggleVote={handleToggleVote}
          onCancelOwnRequest={(queueItemId) => {
            setVoteError(null);
            cancelRequest.mutate(queueItemId);
          }}
        />

        <div className="mt-auto pt-gutter-md">
          <SiteFooter compact />
        </div>
      </div>
    </div>
  );
};
