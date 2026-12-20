import {
  cancelOwnRequestSchema,
  submitTrackRequestSchema,
  toggleVoteSchema,
  type CancelOwnRequestInput,
  type SubmitTrackRequestInput,
  type ToggleVoteInput,
} from "@/features/queue/schemas/queue-schema";
import type { QueueItem } from "@/features/queue/types";
import {
  mapDbQueueItemToQueueItem,
  sortQueuedItems,
  translateQueueRpcError,
  type DbQueueItemRow,
} from "@/features/queue/utils/queue-mapper";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";
import type { NormalizedTrack } from "@/shared/types/domain";

export interface RoomQueueSnapshot {
  nowPlaying: QueueItem | null;
  queued: QueueItem[];
  pendingApproval: QueueItem[];
}

export const fetchRoomQueueClient = async (
  roomId: string,
  guestId?: string | null
): Promise<RoomQueueSnapshot> => {
  if (!roomId) {
    return { nowPlaying: null, queued: [], pendingApproval: [] };
  }

  const supabase = createSupabaseBrowserClient();

  const [itemsResult, votesResult] = await Promise.all([
    supabase
      .from("queue_items")
      .select("*")
      .eq("room_id", roomId)
      .in("status", ["playing", "queued", "pending_approval"])
      .order("vote_count", { ascending: false })
      .order("shuffle_order", { ascending: true }),
    guestId
      ? supabase
          .from("queue_votes")
          .select("queue_item_id")
          .eq("room_id", roomId)
          .eq("guest_id", guestId)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (itemsResult.error) {
    throw new Error(itemsResult.error.message);
  }

  const votedIds = new Set<string>(
    ((votesResult.data ?? []) as Array<{ queue_item_id: string }>).map(
      (vote) => vote.queue_item_id
    )
  );

  const items = ((itemsResult.data ?? []) as DbQueueItemRow[]).map((row) =>
    mapDbQueueItemToQueueItem(row, votedIds)
  );

  const nowPlaying = items.find((item) => item.status === "playing") ?? null;
  const queued = sortQueuedItems(
    items.filter((item) => item.status === "queued")
  );
  const pendingApproval = items.filter(
    (item) => item.status === "pending_approval"
  );

  return { nowPlaying, queued, pendingApproval };
};

export const submitTrackRequestClient = async (
  input: SubmitTrackRequestInput
): Promise<QueueItem> => {
  const parsed = submitTrackRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const { roomId, guestId, guestName, track } = parsed.data;
  const supabase = createSupabaseBrowserClient();

  const { data, error } = await supabase.rpc("submit_track_request", {
    p_room_id: roomId,
    p_guest_id: guestId,
    p_guest_name: guestName || null,
    p_provider: track.provider,
    p_external_track_id: track.externalTrackId,
    p_track_uri: track.uri ?? null,
    p_title: track.title,
    p_artist: track.artist,
    p_cover_url: track.coverUrl ?? null,
    p_duration_ms: track.durationMs,
    p_bpm: track.bpm ?? null,
  });

  if (error || !data) {
    throw new Error(translateQueueRpcError(error?.message));
  }

  const item = mapDbQueueItemToQueueItem(
    data as DbQueueItemRow,
    new Set([(data as DbQueueItemRow).id])
  );
  return item;
};

export const toggleTrackVoteClient = async (
  input: ToggleVoteInput
): Promise<{ voted: boolean; voteCount: number }> => {
  const parsed = toggleVoteSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Voto inválido.");
  }

  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.rpc("toggle_track_vote", {
    p_queue_item_id: parsed.data.queueItemId,
    p_guest_id: parsed.data.guestId,
  });

  if (error) {
    throw new Error(translateQueueRpcError(error.message));
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | { voted?: boolean; vote_count?: number }
    | undefined;

  return {
    voted: Boolean(row?.voted),
    voteCount: row?.vote_count ?? 0,
  };
};

export const cancelOwnRequestClient = async (
  input: CancelOwnRequestInput
): Promise<boolean> => {
  const parsed = cancelOwnRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Cancelación inválida.");
  }

  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.rpc("cancel_own_request", {
    p_queue_item_id: parsed.data.queueItemId,
    p_guest_id: parsed.data.guestId,
  });

  if (error) {
    throw new Error(translateQueueRpcError(error.message));
  }

  return Boolean(data);
};

export const searchTracksViaApi = async (
  query: string,
  signal?: AbortSignal
): Promise<NormalizedTrack[]> => {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  try {
    const response = await fetch(
      `/api/music/search?q=${encodeURIComponent(trimmed)}&limit=10`,
      { signal }
    );

    const payload = (await response.json()) as {
      tracks?: NormalizedTrack[];
      error?: string;
    };

    if (!response.ok) {
      throw new Error(payload.error ?? "No pudimos buscar canciones.");
    }

    return payload.tracks ?? [];
  } catch (err) {
    if (
      signal?.aborted ||
      (err instanceof Error && err.name === "AbortError")
    ) {
      return [];
    }
    throw err;
  }
};
