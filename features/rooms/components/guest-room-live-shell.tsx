"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AudioLines, Dumbbell, Headphones, PartyPopper, WifiOff } from "lucide-react";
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
import { ROOM_MODE_CHIPS } from "@/shared/types/domain";

interface GuestRoomLiveShellProps {
  initialRoom: Room;
}

export const GuestRoomLiveShell = ({
  initialRoom,
}: GuestRoomLiveShellProps) => {
  const [room, setRoom] = useState<Room>(initialRoom);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const isOnline = useOnlineStatus();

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
          setIsReconnecting(false);
          return;
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setIsReconnecting(true);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [initialRoom.id]);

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
            Esta pantalla se reactivará automáticamente apenas el anfitrión
            reanude la sala.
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

  const chips = ROOM_MODE_CHIPS[room.mode];

  return (
    <div
      style={buildRoomThemeStyle(room.accentColor, room.accentSecondary)}
      className="min-h-screen room-ambient-canvas text-on-surface"
    >
      <div className="w-full max-w-md mx-auto px-gutter-md py-gutter-lg flex flex-col gap-gutter-md">
        <header className="sticky top-0 z-20 rounded-lg bg-surface/90 backdrop-blur border border-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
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

          <Badge variant="accent" withDot>
            En Vivo
          </Badge>
        </header>

        {!isOnline || isReconnecting ? (
          <div
            role="status"
            className="flex items-center justify-center gap-2 rounded-md bg-surface-container border border-outline-variant px-3 py-2 text-xs text-on-surface-variant"
          >
            <WifiOff className="w-3.5 h-3.5 text-solar-yellow" aria-hidden="true" />
            <span>Reconectando en tiempo real...</span>
          </div>
        ) : null}

        <Card className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-room-accent">
              Sincronizado en vivo
            </span>
            <Badge variant="mono">PIN: {room.pinCode}</Badge>
          </div>
          <h2 className="font-headline text-lg font-semibold text-on-surface">
            ¡Bienvenido a {room.name}!
          </h2>
          <p className="text-sm text-on-surface-variant">
            Entraste sin iniciar sesión. Cupo configurado por el anfitrión:{" "}
            <strong className="text-on-surface font-mono tabular-nums">
              {room.maxRequestsPerGuest}
            </strong>{" "}
            temas por invitado.
          </p>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {chips.map((chip) => (
              <span
                key={chip}
                className="px-3 py-1 rounded-full text-xs font-semibold bg-room-accent-soft text-room-accent"
              >
                {chip}
              </span>
            ))}
          </div>
        </Card>

        <Card tone="low" className="text-center flex flex-col gap-2">
          <p className="text-xs text-on-surface-variant">
            En la <strong className="text-on-surface">Fase 3</strong> conectaremos
            aquí el buscador de Spotify en vivo y la fila de votación colaborativa
            en tiempo real.
          </p>
        </Card>
      </div>
    </div>
  );
};
