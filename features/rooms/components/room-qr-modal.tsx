"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, QrCode, Tv, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { Room } from "@/features/rooms/types";
import { Button } from "@/shared/components/ui/button";
import { useLockBodyScroll } from "@/shared/hooks/use-lock-body-scroll";

interface RoomQrModalProps {
  room: Room | null;
  onClose: () => void;
}

export const RoomQrModal = ({ room, onClose }: RoomQrModalProps) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);

  useLockBodyScroll(Boolean(room));

  useEffect(() => {
    if (!room) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [room, onClose]);

  if (!room) {
    return null;
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const shareUrl = `${origin}/r/${room.slug}`;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-gutter-md overscroll-contain touch-none"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain touch-auto rounded-lg bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <QrCode className="w-5 h-5 text-room-accent shrink-0" aria-hidden="true" />
            <h2
              id="qr-modal-title"
              className="font-headline text-lg font-semibold text-on-surface truncate"
            >
              Acceso a Sala
            </h2>
          </div>
          <Button variant="icon" onClick={onClose} aria-label="Cerrar modal">
            <X className="w-5 h-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex flex-col items-center gap-gutter-md py-2">
          <div className="text-center flex flex-col items-center gap-1">
            <p className="font-headline text-xl font-bold text-on-surface">
              {room.name}
            </p>
            <p className="text-xs text-on-surface-variant">
              Escanea con la cámara para votar y pedir temas sin iniciar sesión
            </p>
          </div>

          <div className="rounded-lg bg-white p-4 border-4 border-room-accent">
            <QRCodeSVG
              value={shareUrl}
              size={220}
              bgColor="#FFFFFF"
              fgColor="#080B0E"
              level="M"
            />
          </div>

          <Button
            variant="secondary"
            size="md"
            onClick={handleCopyPin}
            className="px-4"
          >
            {copiedPin ? (
              <Check className="w-4 h-4 text-room-accent" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4 text-room-accent" aria-hidden="true" />
            )}
            <span className="font-mono text-base tracking-[0.2em] tabular-nums">
              {copiedPin ? "PIN COPIADO" : `PIN: ${room.pinCode}`}
            </span>
          </Button>
        </div>

        <div className="rounded-md bg-surface-container-low border border-outline-variant p-2.5 flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-on-surface-variant truncate">
            {shareUrl}
          </span>
          <Button variant="secondary" size="sm" onClick={handleCopyUrl}>
            {copiedUrl ? (
              <Check className="w-3.5 h-3.5 text-room-accent" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-room-accent" aria-hidden="true" />
            )}
            <span>{copiedUrl ? "Copiado" : "Copiar link"}</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <Link
            href={`/r/${room.slug}`}
            target="_blank"
            className="min-h-11 rounded-md bg-room-accent text-room-on-accent font-semibold text-sm inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>Vista Invitado</span>
          </Link>
          <Link
            href={`/tv/${room.slug}`}
            target="_blank"
            className="min-h-11 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-surface-container transition-colors"
          >
            <Tv className="w-4 h-4 text-room-accent" aria-hidden="true" />
            <span>Vista TV</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
