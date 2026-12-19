import {
  createRoomSchema,
  updateRoomSchema,
  type CreateRoomInput,
  type UpdateRoomValues,
} from "@/features/rooms/schemas/room-schema";
import type { Room } from "@/features/rooms/types";
import {
  generateRoomPin,
  generateRoomSlug,
  mapDbRoomToRoom,
  validateLogoFile,
  type DbRoomRow,
} from "@/features/rooms/utils/room-mapper";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";

const ROOM_LOGOS_BUCKET = "room-logos";
const MAX_CREATE_RETRIES = 3;

export const fetchHostRoomsClient = async (hostId: string): Promise<Room[]> => {
  if (!hostId) {
    return [];
  }

  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("host_id", hostId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as DbRoomRow[]).map(mapDbRoomToRoom);
};

export const createRoomClient = async (
  hostId: string,
  input: CreateRoomInput
): Promise<Room> => {
  const parsed = createRoomSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Datos de sala inválidos.");
  }

  const supabase = createSupabaseBrowserClient();
  const values = parsed.data;

  for (let attempt = 0; attempt < MAX_CREATE_RETRIES; attempt += 1) {
    const slug = generateRoomSlug(values.name, attempt > 0);
    const pinCode = generateRoomPin();

    const { data, error } = await supabase
      .from("rooms")
      .insert({
        host_id: hostId,
        name: values.name,
        slug,
        pin_code: pinCode,
        mode: values.mode,
        theme_preset: values.themePreset,
        accent_color: values.accentColor,
        accent_secondary: values.accentSecondary,
        max_requests_per_guest: values.maxRequestsPerGuest,
        request_cooldown_seconds: values.requestCooldownSeconds,
        require_approval: values.requireApproval,
        is_live: true,
        is_accepting_requests: true,
      })
      .select("*")
      .single();

    if (error) {
      const isUniqueViolation = error.code === "23505";
      if (isUniqueViolation && attempt < MAX_CREATE_RETRIES - 1) {
        continue;
      }
      throw new Error(error.message);
    }

    const room = mapDbRoomToRoom(data as DbRoomRow);

    await supabase.from("room_sessions").insert({
      room_id: room.id,
      is_active: true,
    });

    return room;
  }

  throw new Error("No pudimos generar un código PIN único. Intenta de nuevo.");
};

export const updateRoomClient = async (
  roomId: string,
  input: UpdateRoomValues
): Promise<Room> => {
  const parsed = updateRoomSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Cambios inválidos.");
  }

  const v = parsed.data;
  const payload: Record<string, unknown> = {};

  if (v.name !== undefined) payload.name = v.name;
  if (v.mode !== undefined) payload.mode = v.mode;
  if (v.themePreset !== undefined) payload.theme_preset = v.themePreset;
  if (v.accentColor !== undefined) payload.accent_color = v.accentColor;
  if (v.accentSecondary !== undefined) payload.accent_secondary = v.accentSecondary;
  if (v.logoUrl !== undefined) payload.logo_url = v.logoUrl;
  if (v.isLive !== undefined) payload.is_live = v.isLive;
  if (v.maxRequestsPerGuest !== undefined) {
    payload.max_requests_per_guest = v.maxRequestsPerGuest;
  }
  if (v.requestCooldownSeconds !== undefined) {
    payload.request_cooldown_seconds = v.requestCooldownSeconds;
  }
  if (v.requireApproval !== undefined) payload.require_approval = v.requireApproval;
  if (v.isAcceptingRequests !== undefined) {
    payload.is_accepting_requests = v.isAcceptingRequests;
  }
  if (v.geofenceEnabled !== undefined) {
    payload.geofence_enabled = v.geofenceEnabled;
  }
  if (v.geofenceRadiusMeters !== undefined) {
    payload.geofence_radius_meters = v.geofenceRadiusMeters;
  }
  if (v.geofenceLat !== undefined) payload.geofence_lat = v.geofenceLat;
  if (v.geofenceLng !== undefined) payload.geofence_lng = v.geofenceLng;

  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("rooms")
    .update(payload)
    .eq("id", roomId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "No pudimos actualizar la sala.");
  }

  return mapDbRoomToRoom(data as DbRoomRow);
};

export const deleteRoomClient = async (roomId: string): Promise<void> => {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("rooms").delete().eq("id", roomId);

  if (error) {
    throw new Error(error.message);
  }
};

export const uploadRoomLogoClient = async (
  hostId: string,
  roomId: string,
  file: File
): Promise<string> => {
  const validationError = validateLogoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const safeExt = /^[a-z0-9]{2,5}$/.test(ext) ? ext : "png";
  const filePath = `${hostId}/${roomId}-${Date.now()}.${safeExt}`;

  const supabase = createSupabaseBrowserClient();
  const { error: uploadError } = await supabase.storage
    .from(ROOM_LOGOS_BUCKET)
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: true,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage
    .from(ROOM_LOGOS_BUCKET)
    .getPublicUrl(filePath);

  return data.publicUrl;
};
