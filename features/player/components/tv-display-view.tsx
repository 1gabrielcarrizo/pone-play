"use client";

import { useEffect, useState } from "react";
import { AudioLines, Disc3, Flame, Music2, Smartphone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useRoomQueue } from "@/features/queue/hooks/use-room-queue";
import type { Room } from "@/features/rooms/types";
import {
  mapDbRoomToRoom,
  type DbRoomRow,
} from "@/features/rooms/utils/room-mapper";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { formatVoteCount } from "@/shared/lib/format";
import { buildRoomThemeStyle } from "@/shared/lib/room-theme";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";

interface TvDisplayViewProps {
  initialRoom: Room;
}

export const TvDisplayView = ({ initialRoom }: TvDisplayViewProps) => {
  const [room, setRoom] = useState<Room>(initialRoom);
  const { data: queue } = useRoomQueue(room.id, null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`tv-room-${initialRoom.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "rooms",
          filter: `id=eq.${initialRoom.id}`,
        },
        (payload) => {
          const updated = payload.new as DbRoomRow | undefined;
          if (updated?.id) {
            setRoom(mapDbRoomToRoom(updated));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [initialRoom.id]);

  const nowPlaying = queue?.nowPlaying ?? null;
  const upcoming = (queue?.queued ?? []).slice(0, 4);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const shareUrl = `${origin}/r/${room.slug}`;

  return (
    <div
      style={buildRoomThemeStyle(room.accentColor, room.accentSecondary)}
      className="relative min-h-screen overflow-hidden room-ambient-canvas text-on-surface flex flex-col justify-between p-gutter-lg xl:p-10 gap-gutter-lg"
    >
      {/* Fondo dinámico inmersivo con la portada de la canción actual */}
      {nowPlaying?.coverUrl ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={nowPlaying.coverUrl}
            alt=""
            className="w-full h-full object-cover scale-115 blur-3xl opacity-45 transition-all duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#080B0E]/82 via-[#080B0E]/68 to-[#080B0E]/88" />
        </div>
      ) : null}

      {/* Barra superior TV */}
      <header className="relative z-10 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-lg overflow-hidden border border-outline-variant bg-surface/80 backdrop-blur flex items-center justify-center shrink-0">
            {room.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={room.logoUrl}
                alt={`Logo de ${room.name}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <AudioLines className="w-9 h-9 text-room-accent" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="font-headline text-3xl xl:text-4xl font-bold text-on-surface truncate">
              {room.name}
            </h1>
            <p className="text-base text-on-surface-variant">
              PonePlay • {room.mode === "gym" ? "Modo Gym" : "Modo Fiesta"}
            </p>
          </div>
        </div>

        <Badge variant="accent" withDot className="text-base px-4 py-2">
          EN VIVO
        </Badge>
      </header>

      {/* Cuerpo principal 2 columnas optimizado para lectura a distancia */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch flex-1">
        {/* Izquierda: Sonando ahora + Próximos temas */}
        <section className="lg:col-span-8 flex flex-col justify-between gap-gutter-lg">
          <Card className="p-gutter-xl bg-surface/80 backdrop-blur-md flex flex-col sm:flex-row items-center gap-gutter-xl border-room-accent/60">
            <div className="w-44 h-44 xl:w-56 xl:h-56 rounded-xl overflow-hidden bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0 shadow-2xl">
              {nowPlaying?.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={nowPlaying.coverUrl}
                  alt={`Portada de ${nowPlaying.title}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Disc3 className="w-20 h-20 text-room-accent/60" aria-hidden="true" />
              )}
            </div>

            <div className="flex flex-col gap-2 min-w-0 flex-1 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-3">
                <span className="text-sm font-semibold uppercase tracking-widest text-room-accent">
                  Sonando ahora
                </span>
                {nowPlaying ? (
                  <div className="flex items-end gap-1 h-5">
                    <span className="w-1 h-full rounded-full bg-room-accent eq-bar-1" />
                    <span className="w-1 h-full rounded-full bg-room-accent eq-bar-2" />
                    <span className="w-1 h-full rounded-full bg-room-accent eq-bar-3" />
                    <span className="w-1 h-full rounded-full bg-room-accent eq-bar-4" />
                  </div>
                ) : null}
              </div>

              <h2 className="font-headline text-3xl sm:text-4xl xl:text-5xl font-bold text-on-surface leading-tight line-clamp-2">
                {nowPlaying ? nowPlaying.title : "Escanea el QR y elige la música"}
              </h2>
              <p className="text-xl xl:text-2xl text-on-surface-variant truncate">
                {nowPlaying
                  ? nowPlaying.artist
                  : "Las canciones más votadas suenan a continuación"}
              </p>
            </div>
          </Card>

          <Card className="p-gutter-lg bg-surface/80 backdrop-blur-md flex flex-col gap-gutter-md flex-1">
            <div className="flex items-center gap-2.5">
              <Flame className="w-6 h-6 text-room-accent" aria-hidden="true" />
              <h3 className="font-headline text-2xl font-semibold text-on-surface">
                Próximos temas más votados
              </h3>
            </div>

            {upcoming.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-6 gap-2">
                <span className="text-4xl" aria-hidden="true">
                  🌝
                </span>
                <p className="font-headline text-xl font-semibold text-on-surface">
                  ¡La cola está vacía!
                </p>
                <p className="text-base text-on-surface-variant">
                  Escanea el QR y pide las próximas canciones desde tu celular.
                </p>
              </div>
            ) : (
              <ol className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {upcoming.map((item, idx) => (
                  <li
                    key={item.id}
                    className="rounded-lg bg-surface-container-low/90 border border-outline-variant p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-lg font-bold text-room-accent tabular-nums w-8 shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="w-12 h-12 rounded-md overflow-hidden bg-surface border border-outline-variant flex items-center justify-center shrink-0">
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
                      <div className="min-w-0">
                        <p className="font-headline text-lg font-semibold text-on-surface truncate">
                          {item.title}
                        </p>
                        <p className="text-sm text-on-surface-variant truncate">
                          {item.artist}
                        </p>
                      </div>
                    </div>

                    <Badge variant="accent" className="font-mono text-base px-3 py-1.5">
                      {formatVoteCount(item.voteCount)}
                    </Badge>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </section>

        {/* Derecha: QR Gigante escaneable a distancia + PIN */}
        <aside className="lg:col-span-4 flex">
          <Card className="w-full p-gutter-xl bg-surface/85 backdrop-blur-md flex flex-col items-center justify-center text-center gap-gutter-lg border-room-accent/50">
            <div className="flex flex-col items-center gap-1.5">
              <div className="inline-flex items-center gap-2 text-room-accent text-sm font-semibold uppercase tracking-wider">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>Sin registro ni app</span>
              </div>
              <h3 className="font-headline text-2xl xl:text-3xl font-bold text-on-surface">
                ¡Elegí la próxima canción!
              </h3>
            </div>

            <div className="rounded-xl bg-white p-5 border-4 border-room-accent shadow-lg">
              <QRCodeSVG
                value={shareUrl}
                size={260}
                bgColor="#FFFFFF"
                fgColor="#080B0E"
                level="M"
              />
            </div>

            <div className="flex flex-col items-center gap-2">
              <span className="text-sm text-on-surface-variant">
                O entra con el código PIN
              </span>
              <span className="font-mono text-4xl xl:text-5xl font-bold tracking-[0.22em] text-room-accent tabular-nums bg-surface-container-low border border-outline-variant rounded-lg px-6 py-3">
                {room.pinCode}
              </span>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
};
