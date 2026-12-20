import { z } from "zod";

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "El color debe ser un código hexadecimal válido (#RRGGBB).");

export const roomModeSchema = z.enum(["party", "gym"]);

export const roomThemePresetSchema = z.enum([
  "verde",
  "fuego",
  "cyberpunk",
  "solar",
  "custom",
  "dynamic",
]);

export const createRoomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(80, "El nombre no puede superar 80 caracteres."),
  mode: roomModeSchema.default("party"),
  themePreset: roomThemePresetSchema.default("verde"),
  accentColor: hexColorSchema.default("#10B981"),
  accentSecondary: hexColorSchema.default("#10B981"),
  maxRequestsPerGuest: z.coerce.number().int().min(0).max(50).default(0),
  requestCooldownSeconds: z.coerce.number().int().min(0).max(3600).default(0),
  requireApproval: z.boolean().default(false),
});

export const updateRoomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(80, "El nombre no puede superar 80 caracteres.")
    .optional(),
  mode: roomModeSchema.optional(),
  themePreset: roomThemePresetSchema.optional(),
  accentColor: hexColorSchema.optional(),
  accentSecondary: hexColorSchema.optional(),
  logoUrl: z.string().url().nullable().optional(),
  isLive: z.boolean().optional(),
  maxRequestsPerGuest: z.coerce.number().int().min(0).max(50).optional(),
  requestCooldownSeconds: z.coerce.number().int().min(0).max(3600).optional(),
  requireApproval: z.boolean().optional(),
  isAcceptingRequests: z.boolean().optional(),
  geofenceEnabled: z.boolean().optional(),
  geofenceRadiusMeters: z.coerce.number().int().min(20).max(5000).optional(),
  geofenceLat: z.number().min(-90).max(90).nullable().optional(),
  geofenceLng: z.number().min(-180).max(180).nullable().optional(),
});

export type CreateRoomInput = z.input<typeof createRoomSchema>;
export type CreateRoomValues = z.output<typeof createRoomSchema>;
export type UpdateRoomValues = z.output<typeof updateRoomSchema>;
