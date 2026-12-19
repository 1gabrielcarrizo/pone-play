"use client";

import { useCallback, useEffect, useState } from "react";
import { AudioLines, Disc3, Flame, Music2, Smartphone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useSmoothPlaybackProgress } from "@/features/player/hooks/use-smooth-playback-progress";
import { useRoomQueue } from "@/features/queue/hooks/use-room-queue";
import type { Room } from "@/features/rooms/types";
import {
  mapDbRoomToRoom,
  type DbRoomRow,
} from "@/features/rooms/utils/room-mapper";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { extractCoverPalette } from "@/shared/lib/cover-color";
import { formatDurationMs, formatVoteCount } from "@/shared/lib/format";
import { buildRoomThemeStyle } from "@/shared/lib/room-theme";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";

interface TvPlaybackSync {
  trackId: string;
  progressMs: number;
  durationMs: number;
  isPlaying: boolean;
}

interface TvDisplayViewProps {
  initialRoom: Room;
}

export const TvDisplayView = ({ initialRoom }: TvDisplayViewProps) => {
  const [room, setRoom] = useState<Room>(initialRoom);
  const [coverPalette, setCoverPalette] = useState<{
    primary: string;
    secondary: string;
  } | null>(null);
  const [liveSync, setLiveSync] = useState<TvPlaybackSync | null>(null);
  const { data: queue } = useRoomQueue(room.id, null);
  const noopSeek = useCallback(() => {}, []);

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

    const playbackChannel = supabase
      .channel(`room-playback-${initialRoom.id}`)
      .on("broadcast", { event: "playback_sync" }, ({ payload }) => {
        const data = payload as Partial<TvPlaybackSync & { sentAt?: number }> | undefined;
        if (!data?.trackId || typeof data.durationMs !== "number") {
          return;
        }
        const latencyMs =
          data.isPlaying && typeof data.sentAt === "number"
            ? Math.max(0, Math.min(2000, Date.now() - data.sentAt))
            : 0;
        setLiveSync({
          trackId: data.trackId,
          progressMs: Math.min(
            data.durationMs,
            Math.max(0, (data.progressMs ?? 0) + latencyMs)
          ),
          durationMs: data.durationMs,
          isPlaying: Boolean(data.isPlaying),
        });
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void playbackChannel.send({
            type: "broadcast",
            event: "request_playback_sync",
            payload: {},
          });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
      void supabase.removeChannel(playbackChannel);
    };
  }, [initialRoom.id]);

  const nowPlaying = queue?.nowPlaying ?? null;
  const coverUrl = nowPlaying?.coverUrl ?? null;

  const isSyncedWithCurrent =
    Boolean(nowPlaying && liveSync && liveSync.trackId === nowPlaying.externalTrackId);
  const tvDurationMs = isSyncedWithCurrent
    ? liveSync!.durationMs
    : (nowPlaying?.durationMs ?? 0);
  const tvServerProgressMs = isSyncedWithCurrent ? liveSync!.progressMs : 0;
  const tvIsPlaying = isSyncedWithCurrent ? liveSync!.isPlaying : Boolean(nowPlaying);

  const { displayProgressMs } = useSmoothPlaybackProgress({
    trackId: nowPlaying?.externalTrackId ?? null,
    serverProgressMs: tvServerProgressMs,
    durationMs: tvDurationMs,
    effectivePlaying: tvIsPlaying,
    isPlayingFromServer: tvIsPlaying,
    onCommitSeek: noopSeek,
  });

  const progressPercent =
    tvDurationMs > 0
      ? Math.min(100, Math.max(0, (displayProgressMs / tvDurationMs) * 100))
      : 0;
  const remainingMs = Math.max(0, tvDurationMs - displayProgressMs);

  // Extrae el color vibrante dominante de la portada de la canción actual
  useEffect(() => {
    let active = true;
    void extractCoverPalette(coverUrl).then((palette) => {
      if (active) {
        setCoverPalette(palette);
      }
    });
    return () => {
      active = false;
    };
  }, [coverUrl]);

  const activeAccent = coverPalette?.primary ?? room.accentColor;
  const activeSecondary = coverPalette?.secondary ?? room.accentSecondary;

  const upcoming = (queue?.queued ?? []).slice(0, 4);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const shareUrl = `${origin}/r/${room.slug}`;

  return (
    <div
      style={buildRoomThemeStyle(activeAccent, activeSecondary)}
      className="relative min-h-screen overflow-hidden room-ambient-canvas text-on-surface flex flex-col justify-between p-gutter-lg xl:p-10 gap-gutter-lg"
    >
      {/* Fondo cinematográfico bien visible con la portada + color dinámico de la canción */}
      {coverUrl ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl}
            alt=""
            className="w-full h-full object-cover scale-110 blur-2xl opacity-70 transition-all duration-700"
          />
          <div
            className="absolute inset-0 transition-colors duration-700"
            style={{
              background:
                "linear-gradient(135deg, rgba(8,11,14,0.58) 0%, rgba(8,11,14,0.44) 50%, rgba(8,11,14,0.72) 100%)",
            }}
          />
        </div>
      ) : null}

      {/* Barra superior TV */}
      <header className="relative z-10 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-lg overflow-hidden border border-white/15 bg-[#080B0E]/65 backdrop-blur-md flex items-center justify-center shrink-0">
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
            <h1 className="font-headline text-3xl xl:text-4xl font-bold text-on-surface truncate drop-shadow">
              {room.name}
            </h1>
            <p className="text-base text-on-surface/85">
              PonePlay • {room.mode === "gym" ? "Modo Gym" : "Modo Fiesta"}
            </p>
          </div>
        </div>

        <Badge variant="accent" withDot className="text-base px-4 py-2 backdrop-blur-md">
          EN VIVO
        </Badge>
      </header>

      {/* Cuerpo principal 2 columnas optimizado para lectura a distancia */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch flex-1">
        {/* Izquierda: Sonando ahora + Próximos temas */}
        <section className="lg:col-span-8 flex flex-col justify-between gap-gutter-lg">
          <Card className="p-gutter-xl bg-[#0B0F15]/68 backdrop-blur-xl flex flex-col sm:flex-row items-center gap-gutter-xl border-room-accent/65">
            <div className="w-44 h-44 xl:w-56 xl:h-56 rounded-xl overflow-hidden bg-surface-container-low border-2 border-room-accent/50 flex items-center justify-center shrink-0 shadow-2xl">
              {coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={coverUrl}
                  alt={`Portada de ${nowPlaying?.title ?? ""}`}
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

              <h2 className="font-headline text-3xl sm:text-4xl xl:text-5xl font-bold text-on-surface leading-tight line-clamp-2 drop-shadow">
                {nowPlaying ? nowPlaying.title : "Escanea el QR y elige la música"}
              </h2>
              <p className="text-xl xl:text-2xl text-on-surface/85 truncate">
                {nowPlaying
                  ? nowPlaying.artist
                  : "Las canciones más votadas suenan a continuación"}
              </p>

              {nowPlaying && tvDurationMs > 0 ? (
                <div className="mt-3 flex flex-col gap-1.5 w-full">
                  <div
                    role="progressbar"
                    aria-label="Progreso de la canción actual"
                    aria-valuenow={Math.round(progressPercent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full bg-room-accent transition-[width] duration-200 ease-linear"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono text-sm xl:text-base font-semibold tabular-nums text-on-surface/85">
                    <span>{formatDurationMs(displayProgressMs)}</span>
                    <span className="text-room-accent">
                      -{formatDurationMs(remainingMs)}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          </Card>

          <Card className="p-gutter-lg bg-[#0B0F15]/68 backdrop-blur-xl flex flex-col gap-gutter-md flex-1 border-white/10">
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
                <p className="text-base text-on-surface/80">
                  Escanea el QR y pide las próximas canciones desde tu celular.
                </p>
              </div>
            ) : (
              <ol className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {upcoming.map((item, idx) => (
                  <li
                    key={item.id}
                    className="rounded-lg bg-[#080B0E]/65 border border-white/10 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-lg font-bold text-room-accent tabular-nums w-8 shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="w-12 h-12 rounded-md overflow-hidden bg-surface border border-white/10 flex items-center justify-center shrink-0">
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
                        <p className="text-sm text-on-surface/75 truncate">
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
          <Card className="w-full p-gutter-xl bg-[#0B0F15]/72 backdrop-blur-xl flex flex-col items-center justify-center text-center gap-gutter-lg border-room-accent/60">
            <div className="flex flex-col items-center gap-1.5">
              <div className="inline-flex items-center gap-2 text-room-accent text-sm font-semibold uppercase tracking-wider">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>Sin registro ni app</span>
              </div>
              <h3 className="font-headline text-2xl xl:text-3xl font-bold text-on-surface">
                ¡Elegí la próxima canción!
              </h3>
            </div>

            <div className="rounded-xl bg-white p-5 border-4 border-room-accent shadow-2xl">
              <QRCodeSVG
                value={shareUrl}
                size={260}
                bgColor="#FFFFFF"
                fgColor="#080B0E"
                level="M"
              />
            </div>

            <div className="flex flex-col items-center gap-2">
              <span className="text-sm text-on-surface/80">
                O entra con el código PIN
              </span>
              <span className="font-mono text-4xl xl:text-5xl font-bold tracking-[0.22em] text-room-accent tabular-nums bg-[#080B0E]/75 border border-room-accent/40 rounded-lg px-6 py-3">
                {room.pinCode}
              </span>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
};
