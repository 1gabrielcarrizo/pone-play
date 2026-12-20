"use client";

import Link from "next/link";
import {
  ArrowLeft,
  AudioLines,
  Check,
  Copy,
  ExternalLink,
  Palette,
  QrCode,
  Sparkles,
  Tv,
  X,
} from "lucide-react";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import type { HostProfile } from "@/features/auth/types";
import type { Room } from "@/features/rooms/types";
import { Button } from "@/shared/components/ui/button";
import { useLockBodyScroll } from "@/shared/hooks/use-lock-body-scroll";
import {
  ROOM_THEME_PRESETS,
  type RoomThemePreset,
} from "@/shared/lib/room-theme";

interface HostMobileDrawerProps {
  isOpen: boolean;
  host: HostProfile;
  room: Room;
  copiedPin: boolean;
  onClose: () => void;
  onOpenQr: () => void;
  onCopyPin: () => void;
  onSelectPreset: (preset: RoomThemePreset) => void;
  onSelectDynamicTheme: () => void;
}

export const HostMobileDrawer = ({
  isOpen,
  host,
  room,
  copiedPin,
  onClose,
  onOpenQr,
  onCopyPin,
  onSelectPreset,
  onSelectDynamicTheme,
}: HostMobileDrawerProps) => {
  useLockBodyScroll(isOpen);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 lg:hidden flex">
      <button
        type="button"
        aria-label="Cerrar menú lateral"
        onClick={onClose}
        className="fixed inset-0 bg-black/75 cursor-pointer"
      />

      <aside
        aria-label="Menú de administración del anfitrión"
        className="relative z-10 w-[85%] max-w-xs h-full bg-surface border-r border-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md overflow-y-auto"
      >
        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2 pb-gutter-sm border-b border-outline-variant">
            <div className="flex items-center gap-2 min-w-0">
              <AudioLines className="w-5 h-5 text-room-accent shrink-0" />
              <span className="font-headline text-base font-semibold text-on-surface truncate">
                {room.name}
              </span>
            </div>
            <Button variant="icon" onClick={onClose} aria-label="Cerrar menú">
              <X className="w-5 h-5" />
            </Button>
          </div>

          <nav className="flex flex-col gap-2">
            <Link
              href="/host"
              onClick={onClose}
              className="min-h-11 px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container flex items-center gap-2.5"
            >
              <ArrowLeft className="w-4 h-4 text-room-accent" />
              <span>Mis Salas y Ajustes</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenQr();
              }}
              className="min-h-11 px-3 py-2 rounded-md bg-room-accent text-room-on-accent text-sm font-semibold flex items-center gap-2.5 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Proyectar Código QR</span>
            </button>

            <button
              type="button"
              onClick={onCopyPin}
              className="min-h-11 px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {copiedPin ? (
                  <Check className="w-4 h-4 text-room-accent" />
                ) : (
                  <Copy className="w-4 h-4 text-room-accent" />
                )}
                <span className="font-mono tabular-nums">
                  {copiedPin ? "PIN copiado" : `Copiar PIN: ${room.pinCode}`}
                </span>
              </span>
            </button>

            <Link
              href={`/tv/${room.slug}`}
              target="_blank"
              onClick={onClose}
              className="min-h-11 px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container flex items-center gap-2.5"
            >
              <Tv className="w-4 h-4 text-room-accent" />
              <span>Abrir Vista Pantalla / TV</span>
            </Link>

            <Link
              href={`/r/${room.slug}`}
              target="_blank"
              onClick={onClose}
              className="min-h-11 px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container flex items-center gap-2.5"
            >
              <ExternalLink className="w-4 h-4 text-room-accent" />
              <span>Abrir Vista Invitado</span>
            </Link>

            {/* Cambio rápido de tema */}
            <div className="rounded-md bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-2 mt-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
                <Palette className="w-4 h-4 text-room-accent" />
                <span>Tema rápido</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Aplicar tema Dinámico según la canción"
                  onClick={onSelectDynamicTheme}
                  className="w-8 h-8 rounded-full border-2 cursor-pointer transition-transform active:scale-95 flex items-center justify-center"
                  style={{
                    background:
                      "linear-gradient(135deg, #10B981 0%, #8B5CF6 50%, #EC4899 100%)",
                    borderColor:
                      room.themePreset === "dynamic" ? "#EDF1FB" : "transparent",
                  }}
                >
                  <Sparkles className="w-4 h-4 text-white" aria-hidden="true" />
                </button>
                {ROOM_THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-label={`Aplicar tema ${preset.name}`}
                    onClick={() => onSelectPreset(preset)}
                    className="w-8 h-8 rounded-full border-2 cursor-pointer transition-transform active:scale-95"
                    style={{
                      backgroundColor: preset.accent,
                      borderColor:
                        room.themePreset === preset.id ? "#EDF1FB" : "transparent",
                    }}
                  />
                ))}
              </div>
            </div>
          </nav>
        </div>

        <div className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-on-surface truncate">
              {host.displayName}
            </p>
            <p className="text-[11px] text-on-surface-variant">Spotify Premium</p>
          </div>
          <SignOutButton />
        </div>
      </aside>
    </div>
  );
};
