"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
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
import { useHostQueueActions } from "@/features/player/hooks/use-host-queue-actions";
import {
  useRoomQueue,
  useToggleVoteMutation,
} from "@/features/queue/hooks/use-room-queue";
import { hostFetchRecentPlayed } from "@/features/queue/services/host-queue-client";
import { RoomQrModal } from "@/features/rooms/components/room-qr-modal";
import { updateRoomClient } from "@/features/rooms/services/rooms-client";
import type { Room } from "@/features/rooms/types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { SiteFooter } from "@/shared/components/ui/site-footer";
import { useCoverPalette } from "@/shared/hooks/use-cover-palette";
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
  const [room, setRoom] = useState<Room>(initialRoom);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);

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
  const fallbackTrack = nowPlayingDb ?? recentQuery.data?.[0] ?? null;

  const existingTrackIds = useMemo(() => {
    const ids = new Set<string>();
    if (nowPlayingDb) ids.add(nowPlayingDb.externalTrackId);
    queuedItems.forEach((item) => ids.add(item.externalTrackId));
    pendingApprovalItems.forEach((item) => ids.add(item.externalTrackId));
    return ids;
  }, [nowPlayingDb, queuedItems, pendingApprovalItems]);

  const recentPlayedItems = useMemo(
    () => recentQuery.data ?? [],
    [recentQuery.data]
  );

  const player = useHostPlayer({
    roomId: room.id,
    roomName: room.name,
    nowPlayingDb,
    fallbackTrack,
    queuedItems,
    recentPlayedItems,
  });

  const queueActions = useHostQueueActions({
    roomId: room.id,
    hostId: host.id,
    existingTrackIds,
    isCurrentlyPlaying: Boolean(player.playback?.isPlaying),
    onPlayNormalizedTrackNow: player.playNormalizedTrackNow,
    onPlaybackCleared: player.notifyPlaybackCleared,
  });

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
    const previousRoom = room;
    setRoom((prev) => ({
      ...prev,
      themePreset: preset.id,
      accentColor: preset.accent,
      accentSecondary: preset.secondary,
    }));
    try {
      const updated = await updateRoomClient(room.id, {
        themePreset: preset.id,
        accentColor: preset.accent,
        accentSecondary: preset.secondary,
      });
      setRoom(updated);
    } catch {
      setRoom(previousRoom);
    }
  };

  const handleSelectDynamicTheme = async () => {
    const previousRoom = room;
    setRoom((prev) => ({
      ...prev,
      themePreset: "dynamic",
    }));
    try {
      const updated = await updateRoomClient(room.id, {
        themePreset: "dynamic",
      });
      setRoom(updated);
    } catch {
      setRoom(previousRoom);
    }
  };

  const isDynamicTheme = room.themePreset === "dynamic";
  const activeCoverUrl =
    player.playback?.currentTrack?.coverUrl ?? fallbackTrack?.coverUrl ?? null;
  const nextCoverUrl = queuedItems[0]?.coverUrl ?? null;
  const coverPalette = useCoverPalette(
    activeCoverUrl,
    isDynamicTheme,
    nextCoverUrl
  );
  const activeAccent = coverPalette?.primary ?? room.accentColor;
  const activeSecondary = coverPalette?.secondary ?? room.accentSecondary;

  // Persiste el color dinámico de la canción actual en DB para que al recargar (F5) o entrar invitados nuevos
  // ya venga pintado desde el milisegundo 0 sin mostrar el verde por defecto
  const lastPersistedPaletteRef = useRef<string>(
    `${room.accentColor}|${room.accentSecondary}`
  );
  useEffect(() => {
    if (!isDynamicTheme || !coverPalette) {
      return;
    }
    const signature = `${coverPalette.primary}|${coverPalette.secondary}`;
    if (signature === lastPersistedPaletteRef.current) {
      return;
    }
    lastPersistedPaletteRef.current = signature;
    void updateRoomClient(room.id, {
      accentColor: coverPalette.primary,
      accentSecondary: coverPalette.secondary,
    }).catch(() => {
      // No bloquea la UI; reintenta en la próxima canción
    });
  }, [isDynamicTheme, coverPalette, room.id]);

  return (
    <div
      style={buildRoomThemeStyle(activeAccent, activeSecondary)}
      className="min-h-screen room-ambient-canvas text-on-surface flex flex-col"
    >
      <div className="w-full max-w-[1440px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg flex-1">
        {/* Header Desktop & Mobile */}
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

        {/* Grid 12 cols Desktop (fila 1 max-content + fila 2 1fr = 0 espacio extra) | Orden móvil */}
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[max-content_1fr_auto] gap-gutter-lg items-start">
          <div className="order-1 lg:col-span-5 lg:col-start-1 lg:row-start-1">
            <HostPlayerCard
              playback={player.playback}
              fallbackTrack={fallbackTrack}
              showCoverBackdrop={isDynamicTheme}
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
              queuedItems={queuedItems}
              onToggleVote={(itemId) => toggleVote.mutate(itemId)}
              onPlayQueuedItemNow={(item) => void player.playQueueItemNow(item)}
              onAddTrack={queueActions.addSingleTrack}
              onPlayTrackNow={queueActions.playSingleTrackNow}
            />

            <HostQueueModeration
              queuedItems={queuedItems}
              pendingApprovalItems={pendingApprovalItems}
              isLoading={isQueueLoading}
              onToggleVote={(itemId) => toggleVote.mutate(itemId)}
              onShuffleQueue={queueActions.shuffleQueue}
              onClearQueue={queueActions.clearQueue}
              onPlayNow={(item) => void player.playQueueItemNow(item)}
              onApprove={queueActions.approveItem}
              onRemove={queueActions.removeItem}
            />
          </div>

          <div className="order-3 lg:col-span-5 lg:col-start-1 lg:row-start-2 lg:row-span-2">
            <HostPlaylistsPanel
              roomId={room.id}
              onImportTracks={queueActions.importPlaylistTracks}
            />
          </div>

          <div className="order-4 lg:col-span-7 lg:col-start-6 lg:row-start-3">
            <HostRecentPlayedCard
              items={recentQuery.data ?? []}
              onRequeue={queueActions.requeueItem}
            />
          </div>
        </div>

        <div className="mt-auto pt-gutter-md">
          <SiteFooter />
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
        onSelectPreset={(preset) => void handleQuickPreset(preset)}
        onSelectDynamicTheme={() => void handleSelectDynamicTheme()}
      />

      <RoomQrModal room={isQrOpen ? room : null} onClose={() => setIsQrOpen(false)} />
    </div>
  );
};
