"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AudioLines,
  Check,
  Copy,
  Dumbbell,
  ExternalLink,
  PartyPopper,
  Play,
  Plus,
  QrCode,
  Radio,
  Trash2,
  Tv,
} from "lucide-react";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { SpotifyLoginButton } from "@/features/auth/components/spotify-login-button";
import type { HostProfile } from "@/features/auth/types";
import { BrandCustomizer } from "@/features/rooms/components/brand-customizer";
import { CreateRoomModal } from "@/features/rooms/components/create-room-modal";
import { RoomQrModal } from "@/features/rooms/components/room-qr-modal";
import { RoomRulesForm } from "@/features/rooms/components/room-rules-form";
import {
  useCreateRoomMutation,
  useDeleteRoomMutation,
  useHostRooms,
  useUpdateRoomMutation,
  useUploadRoomLogoMutation,
} from "@/features/rooms/hooks/use-host-rooms";
import type { Room } from "@/features/rooms/types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { SiteFooter } from "@/shared/components/ui/site-footer";
import { cn } from "@/shared/lib/cn";
import { buildRoomThemeStyle } from "@/shared/lib/room-theme";

interface HostRoomsWorkspaceProps {
  host: HostProfile;
  initialRooms: Room[];
}

export const HostRoomsWorkspace = ({
  host,
  initialRooms,
}: HostRoomsWorkspaceProps) => {
  const { data: rooms = [] } = useHostRooms(host.id, initialRooms);
  const createRoom = useCreateRoomMutation(host.id);
  const updateRoom = useUpdateRoomMutation(host.id);
  const deleteRoom = useDeleteRoomMutation(host.id);
  const uploadLogo = useUploadRoomLogoMutation(host.id);

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(
    initialRooms[0]?.id ?? null
  );
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [qrRoomId, setQrRoomId] = useState<string | null>(null);
  const [copiedPin, setCopiedPin] = useState(false);

  const activeRoom =
    rooms.find((item) => item.id === selectedRoomId) ?? rooms[0] ?? null;
  const qrRoom = rooms.find((item) => item.id === qrRoomId) ?? null;

  const themeStyle = buildRoomThemeStyle(
    activeRoom?.accentColor,
    activeRoom?.accentSecondary
  );

  const handleCopyPin = async () => {
    if (!activeRoom?.pinCode) {
      return;
    }
    try {
      await navigator.clipboard.writeText(activeRoom.pinCode);
      setCopiedPin(true);
      window.setTimeout(() => setCopiedPin(false), 2000);
    } catch {
      setCopiedPin(false);
    }
  };

  const handleDeleteActiveRoom = async () => {
    if (!activeRoom) {
      return;
    }
    const confirmed = window.confirm(
      `¿Eliminar la sala "${activeRoom.name}"? Esta acción borrará su cola y votos.`
    );
    if (!confirmed) {
      return;
    }
    await deleteRoom.mutateAsync(activeRoom.id);
    setSelectedRoomId(null);
  };

  return (
    <div
      style={themeStyle}
      className="min-h-screen room-ambient-canvas text-on-surface flex flex-col"
    >
      <div className="w-full max-w-[1440px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg flex-1">
        {/* 1. Header estilo consola Stitch */}
        <header className="bg-surface border border-outline-variant rounded-lg px-gutter-md sm:px-gutter-lg py-gutter-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <div className="w-12 h-12 rounded-md overflow-hidden border border-outline-variant bg-surface-container-low flex items-center justify-center shrink-0">
              {activeRoom?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeRoom.logoUrl}
                  alt={`Logo de ${activeRoom.name}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <AudioLines className="w-6 h-6 text-room-accent" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-gutter-sm flex-wrap">
                <h1 className="font-headline text-xl font-semibold text-on-surface truncate">
                  {activeRoom ? activeRoom.name : "Panel de Anfitrión — PonePlay"}
                </h1>
                {activeRoom ? (
                  <Badge variant={activeRoom.isLive ? "accent" : "neutral"} withDot>
                    {activeRoom.isLive ? "En Vivo y Transmitiendo" : "Sala Pausada"}
                  </Badge>
                ) : null}
                <Badge variant={host.spotifyConnected ? "accent" : "error"} withDot>
                  {host.spotifyConnected ? "Spotify Conectado" : "Reconectar Spotify"}
                </Badge>
              </div>
              <p className="text-xs text-on-surface-variant truncate mt-0.5">
                {host.displayName} {host.email ? `• ${host.email}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            {activeRoom ? (
              <>
                <Link
                  href={`/host/rooms/${activeRoom.id}`}
                  className="inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2.5 text-sm font-semibold rounded-md bg-room-accent text-room-on-accent hover:opacity-90 transition-opacity"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Abrir Consola en Vivo</span>
                </Link>

                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setQrRoomId(activeRoom.id)}
                >
                  <QrCode className="w-4 h-4 text-room-accent" aria-hidden="true" />
                  <span>Mostrar QR</span>
                </Button>

                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleCopyPin}
                  aria-label={`Copiar código PIN ${activeRoom.pinCode}`}
                >
                  {copiedPin ? (
                    <Check className="w-4 h-4 text-room-accent" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4 text-room-accent" aria-hidden="true" />
                  )}
                  <span className="font-mono tabular-nums">
                    {copiedPin ? "PIN copiado" : `PIN: ${activeRoom.pinCode}`}
                  </span>
                </Button>

                <Link
                  href={`/tv/${activeRoom.slug}`}
                  target="_blank"
                  className="inline-flex items-center justify-center gap-2 min-h-11 px-3.5 py-2 text-sm font-semibold rounded-md bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors"
                >
                  <Tv className="w-4 h-4 text-room-accent" aria-hidden="true" />
                  <span>Vista TV</span>
                </Link>
              </>
            ) : null}

            <Button
              variant="secondary"
              size="md"
              onClick={() => setIsCreateOpen(true)}
            >
              <Plus className="w-4 h-4 text-room-accent" aria-hidden="true" />
              <span>Nueva Sala</span>
            </Button>

            <SignOutButton />
          </div>
        </header>

        {!host.spotifyConnected ? (
          <Card
            tone="low"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
          >
            <p className="text-sm text-on-surface-variant">
              Tu sesión está activa pero falta guardar el token de Spotify en el
              servidor para habilitar búsquedas y reproducción.
            </p>
            <div className="sm:w-60 shrink-0">
              <SpotifyLoginButton label="Reconectar Spotify" nextPath="/host" />
            </div>
          </Card>
        ) : null}

        {/* 2. Selector de Mis Salas */}
        {rooms.length > 0 ? (
          <section aria-label="Mis salas" className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                Mis Salas ({rooms.length})
              </span>
              {activeRoom ? (
                <Link
                  href={`/r/${activeRoom.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-room-accent hover:underline"
                >
                  <span>Abrir Vista Invitado</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            <div className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar pb-1">
              {rooms.map((room) => {
                const isSelected = room.id === activeRoom?.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoomId(room.id)}
                    className={cn(
                      "shrink-0 min-h-11 px-3.5 py-2 rounded-md flex items-center gap-2.5 bg-surface hover:bg-surface-container transition-colors cursor-pointer",
                      isSelected
                        ? "border-2 border-room-accent"
                        : "border border-outline-variant"
                    )}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: room.accentColor }}
                    />
                    {room.mode === "gym" ? (
                      <Dumbbell className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
                    ) : (
                      <PartyPopper className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
                    )}
                    <span className="font-headline text-sm font-semibold text-on-surface">
                      {room.name}
                    </span>
                    <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                      #{room.pinCode}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* 3. Contenido de la sala seleccionada o estado vacío */}
        {activeRoom ? (
          <div className="flex flex-col gap-gutter-lg">
            <BrandCustomizer
              key={`brand-${activeRoom.id}-${activeRoom.accentColor}`}
              room={activeRoom}
              isSaving={updateRoom.isPending}
              isUploadingLogo={uploadLogo.isPending}
              onUpdateBranding={(changes) =>
                updateRoom.mutate({ roomId: activeRoom.id, changes })
              }
              onUploadLogo={async (file) => {
                await uploadLogo.mutateAsync({ roomId: activeRoom.id, file });
              }}
            />

            <RoomRulesForm
              key={`rules-${activeRoom.id}`}
              room={activeRoom}
              isSaving={updateRoom.isPending}
              onSave={async (changes) => {
                await updateRoom.mutateAsync({ roomId: activeRoom.id, changes });
              }}
            />

            <Card
              tone="low"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
            >
              <div className="text-xs text-on-surface-variant">
                Link público de esta sala:{" "}
                <span className="font-mono text-on-surface">/r/{activeRoom.slug}</span>{" "}
                • PIN:{" "}
                <span className="font-mono text-on-surface tabular-nums">
                  {activeRoom.pinCode}
                </span>
              </div>
              <Button
                variant="danger"
                size="sm"
                disabled={deleteRoom.isPending}
                onClick={handleDeleteActiveRoom}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Eliminar sala</span>
              </Button>
            </Card>
          </div>
        ) : (
          <Card className="py-12 flex flex-col items-center text-center gap-gutter-md max-w-xl mx-auto w-full">
            <div className="w-14 h-14 rounded-lg bg-room-accent-soft border border-outline-variant flex items-center justify-center">
              <Radio className="w-7 h-7 text-room-accent" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-2xl font-bold text-on-surface">
                Crea tu primera sala colaborativa
              </h2>
              <p className="text-sm text-on-surface-variant max-w-md">
                Elige modo Fiesta o Gym, personaliza colores y logo, y comparte el
                código QR o PIN para que tus invitados voten la música en vivo.
              </p>
            </div>
            <Button
              variant="primary"
              size="lg"
              onClick={() => setIsCreateOpen(true)}
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
              <span>Crear mi primera sala</span>
            </Button>
          </Card>
        )}

        <div className="mt-auto pt-gutter-md">
          <SiteFooter />
        </div>
      </div>

      <CreateRoomModal
        isOpen={isCreateOpen}
        isSubmitting={createRoom.isPending}
        onClose={() => setIsCreateOpen(false)}
        onCreate={async (input) => {
          const created = await createRoom.mutateAsync(input);
          setSelectedRoomId(created.id);
        }}
      />

      <RoomQrModal room={qrRoom} onClose={() => setQrRoomId(null)} />
    </div>
  );
};
