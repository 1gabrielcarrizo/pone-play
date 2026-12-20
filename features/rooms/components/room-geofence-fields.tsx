"use client";

import { Loader2, MapPin } from "lucide-react";
import { Button } from "@/shared/components/ui/button";

interface RoomGeofenceFieldsProps {
  enabled: boolean;
  radiusMeters: number;
  lat: number | null;
  lng: number | null;
  isLocating: boolean;
  onToggleEnabled: (enabled: boolean) => void;
  onRadiusChange: (meters: number) => void;
  onCaptureLocation: () => void;
}

export const RoomGeofenceFields = ({
  enabled,
  radiusMeters,
  lat,
  lng,
  isLocating,
  onToggleEnabled,
  onRadiusChange,
  onCaptureLocation,
}: RoomGeofenceFieldsProps) => (
  <div className="rounded-md bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-3">
    <label className="flex items-center justify-between gap-2 text-xs font-semibold text-on-surface cursor-pointer">
      <span className="flex items-center gap-2">
        <MapPin className="w-4 h-4 text-room-accent" aria-hidden="true" />
        <span>Limitar pedidos y votos por distancia (GPS)</span>
      </span>
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => onToggleEnabled(e.target.checked)}
        className="h-4 w-4 accent-[var(--room-accent)]"
      />
    </label>

    {enabled ? (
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
            value={radiusMeters}
            onChange={(e) =>
              onRadiusChange(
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
            onClick={onCaptureLocation}
            className="min-h-10 w-full"
          >
            {isLocating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <MapPin className="w-4 h-4 text-room-accent" />
            )}
            <span>
              {lat !== null && lng !== null
                ? "Actualizar ubicación del lugar"
                : "Fijar mi ubicación actual"}
            </span>
          </Button>
          {lat !== null && lng !== null ? (
            <span className="font-mono text-[11px] text-room-accent tabular-nums">
              Ubicación guardada: {lat.toFixed(4)}, {lng.toFixed(4)}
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
);
