import type { Room } from "@/features/rooms/types";
import {
  mapDbRoomToRoom,
  type DbRoomRow,
} from "@/features/rooms/utils/room-mapper";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";

export const listHostRoomsServer = async (hostId: string): Promise<Room[]> => {
  if (!hostId) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("host_id", hostId)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return (data as DbRoomRow[]).map(mapDbRoomToRoom);
};

export const getHostRoomByIdServer = async (
  hostId: string,
  roomId: string
): Promise<Room | null> => {
  if (!hostId || !roomId) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("id", roomId)
    .eq("host_id", hostId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapDbRoomToRoom(data as DbRoomRow);
};

export const getLiveRoomBySlugServer = async (
  slug: string
): Promise<Room | null> => {
  const normalizedSlug = slug?.trim().toLowerCase() ?? "";
  if (!normalizedSlug) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("slug", normalizedSlug)
    .eq("is_live", true)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapDbRoomToRoom(data as DbRoomRow);
};
