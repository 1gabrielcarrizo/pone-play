"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  Palette,
  Pipette,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { UpdateRoomValues } from "@/features/rooms/schemas/room-schema";
import type { Room } from "@/features/rooms/types";
import { validateLogoFile } from "@/features/rooms/utils/room-mapper";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/cn";
import {
  ROOM_THEME_PRESETS,
  sanitizeHexColor,
  type RoomThemePreset,
} from "@/shared/lib/room-theme";

interface BrandCustomizerProps {
  room: Room;
  isSaving: boolean;
  isUploadingLogo: boolean;
  onUpdateBranding: (changes: UpdateRoomValues) => void;
  onUploadLogo: (file: File) => Promise<void>;
}

export const BrandCustomizer = ({
  room,
  isSaving,
  isUploadingLogo,
  onUpdateBranding,
  onUploadLogo,
}: BrandCustomizerProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [customHex, setCustomHex] = useState(room.accentColor);

  const handleSelectPreset = (preset: RoomThemePreset) => {
    setCustomHex(preset.accent);
    onUpdateBranding({
      themePreset: preset.id,
      accentColor: preset.accent,
      accentSecondary: preset.secondary,
    });
  };

  const handleColorCommit = (nextHex: string) => {
    const safeHex = sanitizeHexColor(nextHex);
    setCustomHex(safeHex);
    onUpdateBranding({
      themePreset: "custom",
      accentColor: safeHex,
      accentSecondary: safeHex,
    });
  };

  const handleLogoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    setLogoError(null);
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    const validationError = validateLogoFile(file);
    if (validationError) {
      setLogoError(validationError);
      return;
    }

    try {
      await onUploadLogo(file);
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : "No pudimos subir el logo."
      );
    }
  };

  const isCustomActive = room.themePreset === "custom";
  const isDynamicActive = room.themePreset === "dynamic";

  return (
    <Card className="flex flex-col gap-gutter-md">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <Palette className="w-5 h-5 text-room-accent shrink-0" aria-hidden="true" />
          <div>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Ambiente y Personalización de Sala
            </h2>
            <p className="text-xs text-on-surface-variant">
              Cambia el tema visual y el fondo ambiental en vivo para tu panel y
              todos los invitados conectados.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleLogoFileChange}
            className="hidden"
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={isUploadingLogo}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploadingLogo ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="w-4 h-4 text-room-accent" aria-hidden="true" />
            )}
            <span>{room.logoUrl ? "Cambiar logo" : "Logo (opcional)"}</span>
          </Button>

          {room.logoUrl ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={isSaving || isUploadingLogo}
              onClick={() => onUpdateBranding({ logoUrl: null })}
              aria-label="Quitar logo de la sala"
            >
              <Trash2 className="w-4 h-4 text-error" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      {logoError ? (
        <p role="alert" className="text-xs text-error">
          {logoError}
        </p>
      ) : null}

      <div
        role="group"
        aria-label="Selector de Temas"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-sm"
      >
        {/* Opción Dinámico: adapta color y portada según la canción actual */}
        <button
          type="button"
          aria-pressed={isDynamicActive}
          disabled={isSaving}
          onClick={() =>
            onUpdateBranding({
              themePreset: "dynamic",
            })
          }
          className={cn(
            "text-left bg-surface-container-low rounded-md p-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container transition-all duration-120 cursor-pointer",
            isDynamicActive
              ? "border-2 border-room-accent"
              : "border border-outline-variant"
          )}
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span
              className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center"
              style={{
                background:
                  "linear-gradient(135deg, #10B981 0%, #8B5CF6 50%, #EC4899 100%)",
              }}
            >
              <Sparkles className="w-3.5 h-3.5 text-white" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-sm font-semibold text-on-surface truncate">
                Dinámico
              </span>
              <span className="text-xs text-on-surface-variant truncate">
                Color de la canción
              </span>
            </div>
          </div>

          {isDynamicActive ? (
            <CheckCircle2
              className="w-5 h-5 text-room-accent shrink-0"
              aria-hidden="true"
            />
          ) : null}
        </button>

        {ROOM_THEME_PRESETS.map((preset) => {
          const isActive = room.themePreset === preset.id;

          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isActive}
              disabled={isSaving}
              onClick={() => handleSelectPreset(preset)}
              className={cn(
                "text-left bg-surface-container-low rounded-md p-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container transition-all duration-120 cursor-pointer",
                isActive
                  ? "border-2 border-room-accent"
                  : "border border-outline-variant"
              )}
            >
              <div className="flex items-center gap-gutter-sm min-w-0">
                <div className="flex -space-x-1.5 shrink-0">
                  <span
                    className="w-5 h-5 rounded-full border border-surface"
                    style={{ backgroundColor: preset.accent }}
                  />
                  {preset.secondary !== preset.accent ? (
                    <span
                      className="w-5 h-5 rounded-full border border-surface"
                      style={{ backgroundColor: preset.secondary }}
                    />
                  ) : null}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-headline text-sm font-semibold text-on-surface truncate">
                    {preset.name}
                  </span>
                  <span className="text-xs text-on-surface-variant truncate">
                    {preset.subtitle}
                  </span>
                </div>
              </div>

              {isActive ? (
                <CheckCircle2
                  className="w-5 h-5 text-room-accent shrink-0"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}

        {/* 5.ª tarjeta integrada: Color personalizado libre */}
        <label
          className={cn(
            "text-left bg-surface-container-low rounded-md p-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container transition-all duration-120 cursor-pointer",
            isCustomActive
              ? "border-2 border-room-accent"
              : "border border-outline-variant"
          )}
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="relative w-6 h-6 rounded-full overflow-hidden border border-outline shrink-0 flex items-center justify-center">
              <input
                type="color"
                aria-label="Elegir color personalizado"
                value={sanitizeHexColor(customHex, room.accentColor)}
                onChange={(e) => setCustomHex(e.target.value.toUpperCase())}
                onBlur={(e) => handleColorCommit(e.target.value)}
                className="absolute inset-0 w-10 h-10 -translate-x-2 -translate-y-2 cursor-pointer border-0 bg-transparent"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-sm font-semibold text-on-surface truncate">
                Color libre
              </span>
              <span className="font-mono text-xs text-on-surface-variant tabular-nums truncate">
                {sanitizeHexColor(customHex, room.accentColor)}
              </span>
            </div>
          </div>

          {isCustomActive ? (
            <CheckCircle2
              className="w-5 h-5 text-room-accent shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Pipette
              className="w-4 h-4 text-on-surface-variant shrink-0"
              aria-hidden="true"
            />
          )}
        </label>
      </div>
    </Card>
  );
};
