"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  Dumbbell,
  Loader2,
  MapPin,
  PartyPopper,
  Settings2,
} from "lucide-react";
import type { UpdateRoomValues } from "@/features/rooms/schemas/room-schema";
import type { Room } from "@/features/rooms/types";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/cn";
import type { RoomMode } from "@/shared/types/domain";

interface RoomRulesFormProps {
  room: Room;
  isSaving: boolean;
  onSave: (changes: UpdateRoomValues) => Promise<void>;
}

export const RoomRulesForm = ({
  room,
  isSaving,
  onSave,
}: RoomRulesFormProps) => {
  const [name, setName] = useState(room.name);
  const [mode, setMode] = useState<RoomMode>(room.mode);
  const [isLive, setIsLive] = useState(room.isLive);
  const [isAcceptingRequests, setIsAcceptingRequests] = useState(
    room.isAcceptingRequests
  );
  const [requireApproval, setRequireApproval] = useState(room.requireApproval);
  const [maxRequestsPerGuest, setMaxRequestsPerGuest] = useState(
    room.maxRequestsPerGuest
  );
  const [cooldownSeconds, setCooldownSeconds] = useState(
    room.requestCooldownSeconds
  );
  const [geofenceEnabled, setGeofenceEnabled] = useState(room.geofenceEnabled);
  const [geofenceRadiusMeters, setGeofenceRadiusMeters] = useState(
    room.geofenceRadiusMeters
  );
  const [geofenceLat, setGeofenceLat] = useState<number | null>(
    room.geofenceLat
  );
  const [geofenceLng, setGeofenceLng] = useState<number | null>(
    room.geofenceLng
  );
  const [isLocating, setIsLocating] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleCaptureLocation = () => {
    setErrorMessage(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMessage("Tu navegador no soporta geolocalización GPS.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeofenceLat(Number(position.coords.latitude.toFixed(6)));
        setGeofenceLng(Number(position.coords.longitude.toFixed(6)));
        setIsLocating(false);
      },
      () => {
        setErrorMessage(
          "No pudimos obtener tu ubicación. Permite el acceso al GPS en tu navegador."
        );
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSavedFeedback(false);

    if (geofenceEnabled && (geofenceLat === null || geofenceLng === null)) {
      setErrorMessage(
        'Para activar el límite por distancia primero toca "Fijar mi ubicación actual".'
      );
      return;
    }

    try {
      await onSave({
        name: name.trim(),
        mode,
        isLive,
        isAcceptingRequests,
        requireApproval,
        maxRequestsPerGuest,
        requestCooldownSeconds: cooldownSeconds,
        geofenceEnabled,
        geofenceRadiusMeters,
        geofenceLat,
        geofenceLng,
      });
      setSavedFeedback(true);
      window.setTimeout(() => setSavedFeedback(false), 2200);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No pudimos guardar los ajustes."
      );
    }
  };

  return (
    <Card className="flex flex-col gap-gutter-md">
      <div className="flex items-center gap-gutter-sm">
        <Settings2 className="w-5 h-5 text-room-accent shrink-0" aria-hidden="true" />
        <div>
          <h2 className="font-headline text-lg font-semibold text-on-surface">
            Ajustes de Sala, Anti-Spam y Distancia
          </h2>
          <p className="text-xs text-on-surface-variant">
            Controla modo, cupos por invitado, moderación y rango geográfico opcional.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="edit-room-name"
              className="text-xs font-semibold text-on-surface"
            >
              Nombre visible de la sala
            </label>
            <input
              id="edit-room-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-11 rounded-md bg-surface-container-low border border-outline-variant px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:border-room-accent"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="text-xs font-semibold text-on-surface">
              Modo activo
            </span>
            <div className="grid grid-cols-2 gap-gutter-xs">
              <button
                type="button"
                onClick={() => setMode("party")}
                className={cn(
                  "min-h-11 rounded-md px-3 flex items-center justify-center gap-2 text-xs font-semibold bg-surface-container-low cursor-pointer",
                  mode === "party"
                    ? "border-2 border-room-accent text-on-surface"
                    : "border border-outline-variant text-on-surface-variant"
                )}
              >
                <PartyPopper className="w-4 h-4 text-cyber-pink" />
                <span>Fiesta</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("gym")}
                className={cn(
                  "min-h-11 rounded-md px-3 flex items-center justify-center gap-2 text-xs font-semibold bg-surface-container-low cursor-pointer",
                  mode === "gym"
                    ? "border-2 border-room-accent text-on-surface"
                    : "border border-outline-variant text-on-surface-variant"
                )}
              >
                <Dumbbell className="w-4 h-4 text-verde-electrico" />
                <span>Gym</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="edit-max-requests"
              className="text-xs font-semibold text-on-surface"
            >
              Límite de pedidos por invitado (0 = sin límite)
            </label>
            <input
              id="edit-max-requests"
              type="number"
              min={0}
              max={50}
              value={maxRequestsPerGuest}
              onChange={(e) =>
                setMaxRequestsPerGuest(
                  Math.max(0, Math.min(50, Number(e.target.value) || 0))
                )
              }
              className="w-full min-h-11 rounded-md bg-surface-container-low border border-outline-variant px-3.5 py-2 font-mono text-sm tabular-nums text-on-surface focus:outline-none focus:border-room-accent"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="edit-cooldown"
              className="text-xs font-semibold text-on-surface"
            >
              Tiempo de espera en segundos (0 = sin espera)
            </label>
            <input
              id="edit-cooldown"
              type="number"
              min={0}
              max={3600}
              step={30}
              value={cooldownSeconds}
              onChange={(e) =>
                setCooldownSeconds(
                  Math.max(0, Math.min(3600, Number(e.target.value) || 0))
                )
              }
              className="w-full min-h-11 rounded-md bg-surface-container-low border border-outline-variant px-3.5 py-2 font-mono text-sm tabular-nums text-on-surface focus:outline-none focus:border-room-accent"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
          <label className="flex items-center justify-between gap-2 rounded-md bg-surface-container-low border border-outline-variant px-3 py-2.5 text-xs font-semibold text-on-surface cursor-pointer">
            <span>Sala En Vivo</span>
            <input
              type="checkbox"
              checked={isLive}
              onChange={(e) => setIsLive(e.target.checked)}
              className="h-4 w-4 accent-[var(--room-accent)]"
            />
          </label>

          <label className="flex items-center justify-between gap-2 rounded-md bg-surface-container-low border border-outline-variant px-3 py-2.5 text-xs font-semibold text-on-surface cursor-pointer">
            <span>Aceptar pedidos</span>
            <input
              type="checkbox"
              checked={isAcceptingRequests}
              onChange={(e) => setIsAcceptingRequests(e.target.checked)}
              className="h-4 w-4 accent-[var(--room-accent)]"
            />
          </label>

          <label className="flex items-center justify-between gap-2 rounded-md bg-surface-container-low border border-outline-variant px-3 py-2.5 text-xs font-semibold text-on-surface cursor-pointer">
            <span>Aprobación manual</span>
            <input
              type="checkbox"
              checked={requireApproval}
              onChange={(e) => setRequireApproval(e.target.checked)}
              className="h-4 w-4 accent-[var(--room-accent)]"
            />
          </label>
        </div>

        {/* Control opcional de rango por distancia GPS */}
        <div className="rounded-md bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-3">
          <label className="flex items-center justify-between gap-2 text-xs font-semibold text-on-surface cursor-pointer">
            <span className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-room-accent" aria-hidden="true" />
              <span>Limitar pedidos y votos por distancia (GPS)</span>
            </span>
            <input
              type="checkbox"
              checked={geofenceEnabled}
              onChange={(e) => setGeofenceEnabled(e.target.checked)}
              className="h-4 w-4 accent-[var(--room-accent)]"
            />
          </label>

          {geofenceEnabled ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="edit-geofence-radius"
                  className="text-xs text-on-surface-variant"
                >
                  Radio permitido en metros (20–5000 m)
                </label>
                <input
                  id="edit-geofence-radius"
                  type="number"
                  min={20}
                  max={5000}
                  step={10}
                  value={geofenceRadiusMeters}
                  onChange={(e) =>
                    setGeofenceRadiusMeters(
                      Math.max(20, Math.min(5000, Number(e.target.value) || 20))
                    )
                  }
                  className="w-full min-h-10 rounded-md bg-surface border border-outline-variant px-3 py-2 font-mono text-sm tabular-nums text-on-surface focus:outline-none focus:border-room-accent"
                />
              </div>

              <div className="flex flex-col gap-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isLocating}
                  onClick={handleCaptureLocation}
                  className="min-h-10 w-full"
                >
                  {isLocating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MapPin className="w-4 h-4 text-room-accent" />
                  )}
                  <span>
                    {geofenceLat !== null && geofenceLng !== null
                      ? "Actualizar ubicación del lugar"
                      : "Fijar mi ubicación actual"}
                  </span>
                </Button>
                {geofenceLat !== null && geofenceLng !== null ? (
                  <span className="font-mono text-[11px] text-room-accent tabular-nums">
                    Ubicación guardada: {geofenceLat.toFixed(4)},{" "}
                    {geofenceLng.toFixed(4)}
                  </span>
                ) : (
                  <span className="text-[11px] text-on-surface-variant">
                    Aún sin ubicación fijada
                  </span>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-on-surface-variant">
              Desactivado: cualquier invitado con el QR o PIN puede participar sin
              importar la distancia.
            </p>
          )}
        </div>

        {errorMessage ? (
          <p role="alert" className="text-xs text-error">
            {errorMessage}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-gutter-sm">
          {savedFeedback ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-room-accent">
              <Check className="w-4 h-4" aria-hidden="true" />
              Cambios guardados
            </span>
          ) : null}
          <Button type="submit" variant="primary" disabled={isSaving}>
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : null}
            <span>{isSaving ? "Guardando..." : "Guardar ajustes"}</span>
          </Button>
        </div>
      </form>
    </Card>
  );
};
