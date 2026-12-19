import type { MusicProviderId, QueueItemStatus } from "@/shared/types/domain";

export interface QueueItem {
  id: string;
  roomId: string;
  sessionId: string | null;
  provider: MusicProviderId;
  externalTrackId: string;
  trackUri: string | null;
  title: string;
  artist: string;
  coverUrl: string | null;
  durationMs: number;
  bpm: number | null;
  requestedByGuestId: string | null;
  requestedByName: string | null;
  status: QueueItemStatus;
  voteCount: number;
  shuffleOrder: number;
  createdAt: string;
  playedAt: string | null;
  hasVoted: boolean;
}
