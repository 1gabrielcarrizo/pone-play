import type { QueueItem } from "@/features/queue/types";
import type { MusicProviderId, QueueItemStatus } from "@/shared/types/domain";

export interface DbQueueItemRow {
  id: string;
  room_id: string;
  session_id: string | null;
  provider: string;
  external_track_id: string;
  track_uri: string | null;
  title: string;
  artist: string;
  cover_url: string | null;
  duration_ms: number;
  bpm: number | null;
  requested_by_guest_id: string | null;
  requested_by_name: string | null;
  status: string;
  vote_count: number;
  shuffle_order?: number | null;
  created_at: string;
  played_at: string | null;
}

const VALID_STATUSES: readonly QueueItemStatus[] = [
  "pending_approval",
  "queued",
  "playing",
  "played",
  "skipped",
  "removed",
];

const VALID_PROVIDERS: readonly MusicProviderId[] = ["spotify", "youtube"];

export const mapDbQueueItemToQueueItem = (
  row: DbQueueItemRow,
  votedItemIds?: Set<string>
): QueueItem => ({
  id: row.id,
  roomId: row.room_id,
  sessionId: row.session_id ?? null,
  provider: VALID_PROVIDERS.includes(row.provider as MusicProviderId)
    ? (row.provider as MusicProviderId)
    : "spotify",
  externalTrackId: row.external_track_id,
  trackUri: row.track_uri ?? null,
  title: row.title,
  artist: row.artist,
  coverUrl: row.cover_url ?? null,
  durationMs: row.duration_ms ?? 0,
  bpm: row.bpm ?? null,
  requestedByGuestId: row.requested_by_guest_id ?? null,
  requestedByName: row.requested_by_name ?? null,
  status: VALID_STATUSES.includes(row.status as QueueItemStatus)
    ? (row.status as QueueItemStatus)
    : "queued",
  voteCount: row.vote_count ?? 0,
  shuffleOrder: row.shuffle_order ?? 0,
  createdAt: row.created_at,
  playedAt: row.played_at ?? null,
  hasVoted: votedItemIds?.has(row.id) ?? false,
});

export const sortQueuedItems = (items: readonly QueueItem[]): QueueItem[] =>
  [...items].sort((a, b) => {
    if (b.voteCount !== a.voteCount) {
      return b.voteCount - a.voteCount;
    }
    if (a.shuffleOrder !== b.shuffleOrder) {
      return a.shuffleOrder - b.shuffleOrder;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });

const RPC_ERROR_MAP: Record<string, string> = {
  GUEST_ID_REQUIRED: "No pudimos identificar tu dispositivo. Recarga la página.",
  ROOM_NOT_FOUND: "Esta sala ya no está disponible.",
  REQUESTS_PAUSED: "El anfitrión pausó temporalmente los pedidos de canciones.",
  TRACK_ALREADY_IN_QUEUE: "Esta canción ya está en la cola o sonando ahora. ¡Vótala para subirla!",
  REQUEST_LIMIT_REACHED: "Alcanzaste el límite de pedidos activos. Cancela uno o espera a que suene.",
  COOLDOWN_ACTIVE: "Espera unos momentos antes de pedir otra canción.",
  QUEUE_ITEM_NOT_VOTABLE: "Esta canción ya no está disponible para votar.",
};

export const translateQueueRpcError = (rawMessage?: string | null): string => {
  const message = rawMessage ?? "";
  for (const [code, friendly] of Object.entries(RPC_ERROR_MAP)) {
    if (message.includes(code)) {
      return friendly;
    }
  }
  return "No pudimos completar la acción. Inténtalo de nuevo.";
};
