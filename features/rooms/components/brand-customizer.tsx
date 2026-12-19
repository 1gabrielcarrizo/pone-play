"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { CheckCircle2, ImagePlus, Loader2, Palette, Trash2 } from "lucide-react";
import type { Room } from "@/features/rooms/types";
import type { UpdateRoomValues } from "@/features/rooms/schemas/room-schema";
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

  return (
    <Card className="flex flex-col gap-gutter-md">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <Palette className="w-5 h-5 text-room-accent shrink-0" aria-hidden="true" />
          <div>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Personalización de Marca
            </h2>
            <p className="text-xs text-on-surface-variant">
              Elige un tema con un clic, define tu color propio o sube el logo de
              tu lugar.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <label className="inline-flex items-center gap-2 min-h-11 px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-xs font-semibold text-on-surface cursor-pointer hover:bg-surface-container transition-colors">
            <input
              type="color"
              aria-label="Color de acento personalizado"
              value={sanitizeHexColor(customHex, room.accentColor)}
              onChange={(e) => setCustomHex(e.target.value.toUpperCase())}
              onBlur={(e) => handleColorCommit(e.target.value)}
              className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
            />
            <span className="font-mono tabular-nums">
              {sanitizeHexColor(customHex, room.accentColor)}
            </span>
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleLogoFileChange}
            className="hidden"
          />
          <Button
            variant="secondary"
            size="md"
            disabled={isUploadingLogo}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploadingLogo ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="w-4 h-4 text-room-accent" aria-hidden="true" />
            )}
            <span>{room.logoUrl ? "Cambiar Logo" : "Cargar Logo"}</span>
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
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-sm"
      >
        {ROOM_THEME_PRESETS.map((preset) => {
          const isActive =
            room.themePreset === preset.id ||
            (room.themePreset === "custom" &&
              room.accentColor.toUpperCase() === preset.accent.toUpperCase());

          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isActive}
              disabled={isSaving}
              onClick={() => handleSelectPreset(preset)}
              className={cn(
                "text-left bg-surface-container-low rounded-md p-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-surface-container transition-all duration-120 cursor-pointer",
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
      </div>
    </Card>
  );
};
