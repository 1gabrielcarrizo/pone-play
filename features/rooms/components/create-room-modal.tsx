"use client";

import { useState, type FormEvent } from "react";
import { Dumbbell, Loader2, PartyPopper, X } from "lucide-react";
import {
  createRoomSchema,
  type CreateRoomInput,
} from "@/features/rooms/schemas/room-schema";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/cn";
import {
  ROOM_THEME_PRESETS,
  type RoomThemePresetId,
} from "@/shared/lib/room-theme";
import type { RoomMode } from "@/shared/types/domain";

interface CreateRoomModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (input: CreateRoomInput) => Promise<void>;
}

export const CreateRoomModal = ({
  isOpen,
  isSubmitting,
  onClose,
  onCreate,
}: CreateRoomModalProps) => {
  const [name, setName] = useState("");
  const [mode, setMode] = useState<RoomMode>("party");
  const [presetId, setPresetId] = useState<RoomThemePresetId>("verde");
  const [maxRequests, setMaxRequests] = useState(3);
  const [cooldownMinutes, setCooldownMinutes] = useState(3);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) {
    return null;
  }

  const selectedPreset =
    ROOM_THEME_PRESETS.find((item) => item.id === presetId) ??
    ROOM_THEME_PRESETS[0];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const payload: CreateRoomInput = {
      name,
      mode,
      themePreset: selectedPreset.id,
      accentColor: selectedPreset.accent,
      accentSecondary: selectedPreset.secondary,
      maxRequestsPerGuest: maxRequests,
      requestCooldownSeconds: cooldownMinutes * 60,
      requireApproval: false,
    };

    const parsed = createRoomSchema.safeParse(payload);
    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Revisa los datos de la sala."
      );
      return;
    }

    try {
      await onCreate(payload);
      setName("");
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No pudimos crear la sala."
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-room-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-gutter-md"
    >
      <div className="w-full max-w-lg rounded-lg bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2
              id="create-room-title"
              className="font-headline text-xl font-semibold text-on-surface"
            >
              Crear nueva sala
            </h2>
            <p className="text-xs text-on-surface-variant">
              Generaremos automáticamente un código PIN y un link QR único.
            </p>
          </div>
          <Button
            variant="icon"
            onClick={onClose}
            aria-label="Cerrar modal"
            disabled={isSubmitting}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="new-room-name"
              className="text-xs font-semibold text-on-surface"
            >
              Nombre de la sala o evento
            </label>
            <input
              id="new-room-name"
              type="text"
              required
              maxLength={80}
              placeholder={
                mode === "gym"
                  ? "Ej: Iron Gym - Salón Principal"
                  : "Ej: Cumple de Sofi / Previa Sábado"
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-11 rounded-md bg-surface-container-low border border-outline-variant px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-room-accent focus:ring-2 focus:ring-room-accent/30"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="text-xs font-semibold text-on-surface">
              Modo de la sala
            </span>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => setMode("party")}
                className={cn(
                  "rounded-md p-3 text-left flex items-center gap-2.5 bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer",
                  mode === "party"
                    ? "border-2 border-room-accent"
                    : "border border-outline-variant"
                )}
              >
                <PartyPopper className="w-5 h-5 text-cyber-pink shrink-0" />
                <div>
                  <div className="font-headline text-sm font-semibold text-on-surface">
                    Modo Fiesta
                  </div>
                  <div className="text-[11px] text-on-surface-variant">
                    Eventos, previas, bares
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode("gym")}
                className={cn(
                  "rounded-md p-3 text-left flex items-center gap-2.5 bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer",
                  mode === "gym"
                    ? "border-2 border-room-accent"
                    : "border border-outline-variant"
                )}
              >
                <Dumbbell className="w-5 h-5 text-verde-electrico shrink-0" />
                <div>
                  <div className="font-headline text-sm font-semibold text-on-surface">
                    Modo Gym
                  </div>
                  <div className="text-[11px] text-on-surface-variant">
                    Entrenamiento y clubes
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="text-xs font-semibold text-on-surface">
              Tema visual inicial
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-xs">
              {ROOM_THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPresetId(preset.id)}
                  className={cn(
                    "rounded-md px-2.5 py-2 flex items-center gap-2 bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface cursor-pointer",
                    presetId === preset.id
                      ? "border-2 border-room-accent"
                      : "border border-outline-variant"
                  )}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: preset.accent }}
                  />
                  <span className="truncate">{preset.name.split(" ")[0]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="new-room-max-req"
                className="text-xs font-semibold text-on-surface"
              >
                Pedidos por invitado
              </label>
              <input
                id="new-room-max-req"
                type="number"
                min={1}
                max={20}
                value={maxRequests}
                onChange={(e) =>
                  setMaxRequests(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                }
                className="w-full min-h-11 rounded-md bg-surface-container-low border border-outline-variant px-3 py-2 font-mono text-sm tabular-nums text-on-surface focus:outline-none focus:border-room-accent"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="new-room-cooldown"
                className="text-xs font-semibold text-on-surface"
              >
                Espera entre pedidos (min)
              </label>
              <input
                id="new-room-cooldown"
                type="number"
                min={0}
                max={60}
                value={cooldownMinutes}
                onChange={(e) =>
                  setCooldownMinutes(
                    Math.max(0, Math.min(60, Number(e.target.value) || 0))
                  )
                }
                className="w-full min-h-11 rounded-md bg-surface-container-low border border-outline-variant px-3 py-2 font-mono text-sm tabular-nums text-on-surface focus:outline-none focus:border-room-accent"
              />
            </div>
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs text-error">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-gutter-sm pt-2">
            <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>{isSubmitting ? "Creando..." : "Crear sala"}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
