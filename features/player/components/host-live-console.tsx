"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  AudioLines,
  Check,
  Copy,
  Menu,
  QrCode,
  Tv,
} from "lucide-react";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { HostProfile } from "@/features/auth/types";
import { HostMobileDrawer } from "@/features/player/components/host-mobile-drawer";
import { HostPlayerCard } from "@/features/player/components/host-player-card";
import { HostPlaylistsPanel } from "@/features/player/components/host-playlists-panel";
import { HostQuickSearch } from "@/features/player/components/host-quick-search";
import { HostQueueModeration } from "@/features/player/components/host-queue-moderation";
import { HostRecentPlayedCard } from "@/features/player/components/host-recent-played-card";
import { useHostPlayer } from "@/features/player/hooks/use-host-player";
import {
  roomQueueQueryKey,
  useRoomQueue,
  useToggleVoteMutation,
} from "@/features/queue/hooks/use-room-queue";
import {
  toggleTrackVoteClient,
  type RoomQueueSnapshot,
} from "@/features/queue/services/queue-client";
import {
  hostAddTrackToQueue,
  hostApproveQueueItem,
  hostClearQueue,
  hostFetchRecentPlayed,
  hostImportPlaylistToQueue,
  hostRemoveQueueItem,
  hostRequeueTrack,
  hostShuffleQueue,
} from "@/features/queue/services/host-queue-client";
import { sortQueuedItems } from "@/features/queue/utils/queue-mapper";
import { RoomQrModal } from "@/features/rooms/components/room-qr-modal";
import { updateRoomClient } from "@/features/rooms/services/rooms-client";
import type { Room } from "@/features/rooms/types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  buildRoomThemeStyle,
  type RoomThemePreset,
} from "@/shared/lib/room-theme";

interface HostLiveConsoleProps {
  host: HostProfile;
  initialRoom: Room;
}

export const HostLiveConsole = ({
  host,
  initialRoom,
}: HostLiveConsoleProps) => {
  const queryClient = useQueryClient();
  const [room, setRoom] = useState<Room>(initialRoom);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);
  const clearQueuePromiseRef = useRef<Promise<void> | null>(null);

  const { data: queue, isLoading: isQueueLoading } = useRoomQueue(
    room.id,
    host.id
  );
  const toggleVote = useToggleVoteMutation(room.id, host.id);
  const recentQuery = useQuery({
    queryKey: ["host-recent-played", room.id],
    queryFn: () => hostFetchRecentPlayed(room.id),
    staleTime: 15_000,
  });

  const queuedItems = useMemo(() => queue?.queued ?? [], [queue?.queued]);
  const pendingApprovalItems = useMemo(
    () => queue?.pendingApproval ?? [],
    [queue?.pendingApproval]
  );
  const nowPlayingDb = queue?.nowPlaying ?? null;

  const queuedByExternalId = useMemo(() => {
    const map = new Map<string, (typeof queuedItems)[number]>();
    queuedItems.forEach((item) => map.set(item.externalTrackId, item));
    return map;
  }, [queuedItems]);

  const existingTrackIds = useMemo(() => {
    const ids = new Set<string>();
    if (nowPlayingDb) ids.add(nowPlayingDb.externalTrackId);
    queuedItems.forEach((item) => ids.add(item.externalTrackId));
    pendingApprovalItems.forEach((item) => ids.add(item.externalTrackId));
    return ids;
  }, [nowPlayingDb, queuedItems, pendingApprovalItems]);

  const player = useHostPlayer({
    roomId: room.id,
    roomName: room.name,
    nowPlayingDb,
    queuedItems,
  });

  const refreshQueue = () => {
    void queryClient.invalidateQueries({ queryKey: ["room-queue", room.id] });
    void queryClient.invalidateQueries({
      queryKey: ["host-recent-played", room.id],
    });
  };

  const handleCopyPin = async () => {
    try {
      await navigator.clipboard.writeText(room.pinCode);
      setCopiedPin(true);
      window.setTimeout(() => setCopiedPin(false), 2000);
    } catch {
      setCopiedPin(false);
    }
  };

  const handleQuickPreset = async (preset: RoomThemePreset) => {
    const updated = await updateRoomClient(room.id, {
      themePreset: preset.id,
      accentColor: preset.accent,
      accentSecondary: preset.secondary,
    });
    setRoom(updated);
  };

  return (
    <div
      style={buildRoomThemeStyle(room.accentColor, room.accentSecondary)}
      className="min-h-screen room-ambient-canvas text-on-surface"
    >
      <div className="w-full max-w-[1440px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Header Desktop & Mobile (sin solapamientos en pantallas angostas) */}
        <header className="bg-surface border border-outline-variant rounded-lg px-3 sm:px-gutter-lg py-2.5 sm:py-gutter-md flex items-center justify-between gap-2 sm:gap-gutter-sm">
          <div className="flex items-center gap-2 sm:gap-gutter-sm min-w-0 flex-1">
            <Button
              variant="icon"
              onClick={() => setIsDrawerOpen(true)}
              aria-label="Abrir menú lateral"
              className="lg:hidden shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </Button>

            <Link
              href="/host"
              aria-label="Volver a Mis Salas"
              className="hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-md bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </Link>

            <div className="hidden sm:flex w-11 h-11 rounded-md overflow-hidden border border-outline-variant bg-surface-container-low items-center justify-center shrink-0">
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

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="font-headline text-base sm:text-xl font-semibold text-on-surface truncate">
                  {room.name}
                </h1>
                <div className="hidden sm:block shrink-0">
                  <Badge variant={room.isLive ? "accent" : "neutral"} withDot>
                    {room.isLive ? "En Vivo" : "Pausada"}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-on-surface-variant min-w-0">
                <span className="inline-flex sm:hidden items-center gap-1 text-room-accent font-semibold shrink-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      room.isLive ? "bg-room-accent" : "bg-on-surface-variant"
                    }`}
                  />
                  {room.isLive ? "En Vivo" : "Pausada"}
                </span>
                <span className="sm:hidden shrink-0">•</span>
                <span className="truncate">
                  {room.mode === "gym" ? "Modo Gym" : "Modo Fiesta"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
            <Button
              variant="primary"
              size="md"
              onClick={() => setIsQrOpen(true)}
              aria-label="Mostrar código QR de la sala"
              className="px-3 sm:px-4"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Mostrar QR</span>
            </Button>

            <Button
              variant="secondary"
              size="md"
              onClick={handleCopyPin}
              className="hidden sm:inline-flex"
            >
              {copiedPin ? (
                <Check className="w-4 h-4 text-room-accent" />
              ) : (
                <Copy className="w-4 h-4 text-room-accent" />
              )}
              <span className="font-mono tabular-nums">
                {copiedPin ? "Copiado" : `PIN: ${room.pinCode}`}
              </span>
            </Button>

            <Link
              href={`/tv/${room.slug}`}
              target="_blank"
              className="hidden md:inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-md bg-surface-container-low border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container transition-colors"
            >
              <Tv className="w-4 h-4 text-room-accent" aria-hidden="true" />
              <span>Vista TV</span>
            </Link>

            <div className="hidden lg:block">
              <SignOutButton />
            </div>
          </div>
        </header>

        {/* Grid 12 cols Desktop (fila 1 max-content + fila 2 1fr = 0 espacio extra) | Orden móvil: Player → Búsqueda → Cola → Playlists → Recientes */}
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[max-content_1fr_auto] gap-gutter-lg items-start">
          <div className="order-1 lg:col-span-5 lg:col-start-1 lg:row-start-1">
            <HostPlayerCard
              playback={player.playback}
              fallbackTrack={nowPlayingDb ?? recentQuery.data?.[0] ?? null}
              devices={player.devices}
              activeDeviceId={player.activeDeviceId}
              webSdkStatus={player.webSdkStatus}
              isUsingWebPlayer={player.isUsingWebPlayer}
              playerError={player.playerError}
              onTogglePlayPause={player.togglePlayPause}
              onPrevious={player.playPrevious}
              onNext={player.playNextWinningTrack}
              onSeek={player.seekTo}
              onVolumeChange={player.setVolume}
              onSelectDevice={player.transferDevice}
            />
          </div>

          <div className="order-2 lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:row-span-2 flex flex-col gap-gutter-lg">
            <HostQuickSearch
              roomMode={room.mode}
              nowPlayingExternalId={nowPlayingDb?.externalTrackId ?? null}
              queuedByExternalId={queuedByExternalId}
              onToggleVote={(itemId) => {
                toggleVote.mutate(itemId);
              }}
              onPlayQueuedItemNow={(item) => {
                void player.playQueueItemNow(item);
              }}
              onAddTrack={async (track) => {
                const key = roomQueueQueryKey(room.id, host.id);
                if (clearQueuePromiseRef.current) {
                  await clearQueuePromiseRef.current;
                }
                await queryClient.cancelQueries({
                  queryKey: ["room-queue", room.id],
                });
                const inserted = await hostAddTrackToQueue(
                  room.id,
                  track,
                  "queued"
                );
                // Suma el voto inicial del anfitrión para que suba arriba sobre playlists de 0 votos
                const voteResult = await toggleTrackVoteClient({
                  queueItemId: inserted.id,
                  guestId: host.id,
                }).catch(() => ({ voted: false, voteCount: inserted.voteCount }));

                const prioritizedItem = {
                  ...inserted,
                  hasVoted: voteResult.voted,
                  voteCount: voteResult.voteCount,
                };

                queryClient.setQueryData<RoomQueueSnapshot>(key, (prev) => {
                  const base = prev ?? {
                    nowPlaying: null,
                    queued: [],
                    pendingApproval: [],
                  };
                  if (base.queued.some((i) => i.id === prioritizedItem.id)) {
                    return base;
                  }
                  return {
                    ...base,
                    queued: sortQueuedItems([...base.queued, prioritizedItem]),
                  };
                });
              }}
              onPlayTrackNow={async (track) => {
                const inserted = await hostAddTrackToQueue(
                  room.id,
                  track,
                  "queued"
                );
                await player.playQueueItemNow(inserted);
                refreshQueue();
              }}
            />

            <HostQueueModeration
              queuedItems={queuedItems}
              pendingApprovalItems={pendingApprovalItems}
              autoEnqueuedTrackId={player.autoEnqueuedTrackId}
              isLoading={isQueueLoading}
              onToggleVote={(itemId) => {
                toggleVote.mutate(itemId);
              }}
              onShuffleQueue={() => {
                void hostShuffleQueue(room.id).then(refreshQueue);
              }}
              onClearQueue={() => {
                const isCurrentlyPlaying = Boolean(player.playback?.isPlaying);
                const includePlaying = !isCurrentlyPlaying;
                const key = roomQueueQueryKey(room.id, host.id);
                void queryClient.cancelQueries({
                  queryKey: ["room-queue", room.id],
                });
                queryClient.setQueryData<RoomQueueSnapshot>(key, (prev) => {
                  if (!prev) return prev;
                  return {
                    ...prev,
                    queued: [],
                    nowPlaying: includePlaying ? null : prev.nowPlaying,
                  };
                });
                if (includePlaying) {
                  player.notifyPlaybackCleared();
                }
                clearQueuePromiseRef.current = hostClearQueue(
                  room.id,
                  includePlaying
                ).finally(() => {
                  clearQueuePromiseRef.current = null;
                });
              }}
              onPlayNow={(item) => {
                void player.playQueueItemNow(item);
              }}
              onApprove={(itemId) => {
                const key = roomQueueQueryKey(room.id, host.id);
                queryClient.setQueryData<RoomQueueSnapshot>(key, (prev) => {
                  if (!prev) return prev;
                  const target = prev.pendingApproval.find((i) => i.id === itemId);
                  if (!target) return prev;
                  return {
                    ...prev,
                    pendingApproval: prev.pendingApproval.filter(
                      (i) => i.id !== itemId
                    ),
                    queued: [...prev.queued, { ...target, status: "queued" }],
                  };
                });
                void hostApproveQueueItem(itemId).finally(refreshQueue);
              }}
              onRemove={(itemId) => {
                const key = roomQueueQueryKey(room.id, host.id);
                queryClient.setQueryData<RoomQueueSnapshot>(key, (prev) => {
                  if (!prev) return prev;
                  return {
                    ...prev,
                    queued: prev.queued.filter((i) => i.id !== itemId),
                    pendingApproval: prev.pendingApproval.filter(
                      (i) => i.id !== itemId
                    ),
                  };
                });
                void hostRemoveQueueItem(itemId).finally(refreshQueue);
              }}
            />
          </div>

          <div className="order-3 lg:col-span-5 lg:col-start-1 lg:row-start-2 lg:row-span-2">
            <HostPlaylistsPanel
              roomId={room.id}
              onImportTracks={async (tracks) => {
                const key = roomQueueQueryKey(room.id, host.id);
                if (clearQueuePromiseRef.current) {
                  await clearQueuePromiseRef.current;
                }
                await queryClient.cancelQueries({
                  queryKey: ["room-queue", room.id],
                });
                const insertedItems = await hostImportPlaylistToQueue(
                  room.id,
                  tracks,
                  existingTrackIds
                );
                if (insertedItems.length > 0) {
                  queryClient.setQueryData<RoomQueueSnapshot>(key, (prev) => {
                    const base = prev ?? {
                      nowPlaying: null,
                      queued: [],
                      pendingApproval: [],
                    };
                    const existingIds = new Set(base.queued.map((i) => i.id));
                    const fresh = insertedItems.filter(
                      (i) => !existingIds.has(i.id)
                    );
                    return {
                      ...base,
                      queued: sortQueuedItems([...base.queued, ...fresh]),
                    };
                  });
                }
                return insertedItems.length;
              }}
            />
          </div>

          <div className="order-4 lg:col-span-7 lg:col-start-6 lg:row-start-3">
            <HostRecentPlayedCard
              items={recentQuery.data ?? []}
              onRequeue={(itemId) => {
                void hostRequeueTrack(itemId).then(refreshQueue);
              }}
            />
          </div>
        </div>
      </div>

      <HostMobileDrawer
        isOpen={isDrawerOpen}
        host={host}
        room={room}
        copiedPin={copiedPin}
        onClose={() => setIsDrawerOpen(false)}
        onOpenQr={() => setIsQrOpen(true)}
        onCopyPin={handleCopyPin}
        onSelectPreset={(preset) => {
          void handleQuickPreset(preset);
        }}
      />

      <RoomQrModal room={isQrOpen ? room : null} onClose={() => setIsQrOpen(false)} />
    </div>
  );
};
