import type { QueueItem } from "@/features/queue/types";
import {
  mapDbQueueItemToQueueItem,
  type DbQueueItemRow,
} from "@/features/queue/utils/queue-mapper";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";
import type { NormalizedTrack } from "@/shared/types/domain";

const getActiveSessionId = async (roomId: string): Promise<string | null> => {
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase
    .from("room_sessions")
    .select("id")
    .eq("room_id", roomId)
    .eq("is_active", true)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (data as { id?: string } | null)?.id ?? null;
};

export const hostAddTrackToQueue = async (
  roomId: string,
  track: NormalizedTrack,
  status: "queued" | "playing" = "queued"
): Promise<QueueItem> => {
  const supabase = createSupabaseBrowserClient();
  const sessionId = await getActiveSessionId(roomId);

  if (status === "playing") {
    await supabase
      .from("queue_items")
      .update({ status: "played" })
      .eq("room_id", roomId)
      .eq("status", "playing");
  }

  const { data, error } = await supabase
    .from("queue_items")
    .insert({
      room_id: roomId,
      session_id: sessionId,
      provider: track.provider,
      external_track_id: track.externalTrackId,
      track_uri: track.uri ?? null,
      title: track.title.slice(0, 140),
      artist: track.artist.slice(0, 140),
      cover_url: track.coverUrl ?? null,
      duration_ms: Math.max(0, track.durationMs ?? 0),
      bpm: track.bpm ?? null,
      requested_by_name: null,
      status,
      vote_count: 0,
      shuffle_order: Math.random(),
      played_at: status === "playing" ? new Date().toISOString() : null,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "No pudimos agregar la canción.");
  }

  return mapDbQueueItemToQueueItem(data as DbQueueItemRow);
};

export const hostImportPlaylistToQueue = async (
  roomId: string,
  tracks: NormalizedTrack[],
  existingTrackIds: Set<string>
): Promise<QueueItem[]> => {
  const seen = new Set<string>(existingTrackIds);
  const freshTracks = tracks.filter((track) => {
    if (seen.has(track.externalTrackId)) {
      return false;
    }
    seen.add(track.externalTrackId);
    return true;
  });

  if (freshTracks.length === 0) {
    return [];
  }

  const supabase = createSupabaseBrowserClient();
  const sessionId = await getActiveSessionId(roomId);

  const rows = freshTracks.map((track) => ({
    room_id: roomId,
    session_id: sessionId,
    provider: track.provider,
    external_track_id: track.externalTrackId,
    track_uri: track.uri ?? null,
    title: track.title.slice(0, 140),
    artist: track.artist.slice(0, 140),
    cover_url: track.coverUrl ?? null,
    duration_ms: Math.max(0, track.durationMs ?? 0),
    bpm: track.bpm ?? null,
    requested_by_name: null,
    status: "queued",
    vote_count: 0,
    shuffle_order: Math.random(),
  }));

  const { data, error } = await supabase
    .from("queue_items")
    .insert(rows)
    .select("*");
  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as DbQueueItemRow[]).map((row) =>
    mapDbQueueItemToQueueItem(row)
  );
};

export const hostMarkItemPlaying = async (
  roomId: string,
  queueItemId: string
): Promise<void> => {
  const supabase = createSupabaseBrowserClient();

  await supabase
    .from("queue_items")
    .update({ status: "played" })
    .eq("room_id", roomId)
    .eq("status", "playing");

  const { error } = await supabase
    .from("queue_items")
    .update({
      status: "playing",
      played_at: new Date().toISOString(),
    })
    .eq("id", queueItemId);

  if (error) {
    throw new Error(error.message);
  }
};

export const hostApproveQueueItem = async (
  queueItemId: string
): Promise<void> => {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from("queue_items")
    .update({ status: "queued" })
    .eq("id", queueItemId);

  if (error) {
    throw new Error(error.message);
  }
};

export const hostRemoveQueueItem = async (
  queueItemId: string
): Promise<void> => {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from("queue_items")
    .update({ status: "removed" })
    .eq("id", queueItemId);

  if (error) {
    throw new Error(error.message);
  }
};

export const hostClearQueue = async (
  roomId: string,
  includePlaying = false
): Promise<void> => {
  const supabase = createSupabaseBrowserClient();
  const statuses = includePlaying ? ["queued", "playing"] : ["queued"];
  const { error } = await supabase
    .from("queue_items")
    .update({ status: "removed" })
    .eq("room_id", roomId)
    .in("status", statuses);

  if (error) {
    throw new Error(error.message);
  }
};

export const hostMarkCurrentPlayed = async (roomId: string): Promise<void> => {
  const supabase = createSupabaseBrowserClient();
  await supabase
    .from("queue_items")
    .update({ status: "played" })
    .eq("room_id", roomId)
    .eq("status", "playing");
};

export const hostFetchRecentPlayed = async (
  roomId: string
): Promise<QueueItem[]> => {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("queue_items")
    .select("*")
    .eq("room_id", roomId)
    .in("status", ["played", "skipped"])
    .order("played_at", { ascending: false })
    .limit(6);

  if (error || !data) {
    return [];
  }

  return (data as DbQueueItemRow[]).map((row) => mapDbQueueItemToQueueItem(row));
};

export const hostRequeueTrack = async (queueItemId: string): Promise<void> => {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from("queue_items")
    .update({ status: "queued", shuffle_order: Math.random() })
    .eq("id", queueItemId);

  if (error) {
    throw new Error(error.message);
  }
};

export const hostShuffleQueue = async (roomId: string): Promise<number> => {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.rpc("shuffle_room_queue", {
    p_room_id: roomId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return Number(data ?? 0);
};
