"use client";

import { useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { roomQueueQueryKey } from "@/features/queue/hooks/use-room-queue";
import {
  hostAddTrackToQueue,
  hostApproveQueueItem,
  hostClearQueue,
  hostImportPlaylistToQueue,
  hostRemoveQueueItem,
  hostRequeueTrack,
  hostShuffleQueue,
} from "@/features/queue/services/host-queue-client";
import {
  toggleTrackVoteClient,
  type RoomQueueSnapshot,
} from "@/features/queue/services/queue-client";
import type { QueueItem } from "@/features/queue/types";
import { sortQueuedItems } from "@/features/queue/utils/queue-mapper";
import type { NormalizedTrack } from "@/shared/types/domain";

interface UseHostQueueActionsOptions {
  roomId: string;
  hostId: string;
  existingTrackIds: Set<string>;
  isCurrentlyPlaying: boolean;
  onPlayQueueItemNow: (item: QueueItem) => Promise<void>;
  onPlaybackCleared: () => void;
}

const EMPTY_SNAPSHOT: RoomQueueSnapshot = {
  nowPlaying: null,
  queued: [],
  pendingApproval: [],
};

/**
 * Orquesta todas las mutaciones optimistas de la cola del anfitrión
 * (agregar tema con prioridad, importar playlist, mezclar, vaciar, aprobar y eliminar).
 */
export const useHostQueueActions = ({
  roomId,
  hostId,
  existingTrackIds,
  isCurrentlyPlaying,
  onPlayQueueItemNow,
  onPlaybackCleared,
}: UseHostQueueActionsOptions) => {
  const queryClient = useQueryClient();
  const clearQueuePromiseRef = useRef<Promise<void> | null>(null);
  const queueKey = roomQueueQueryKey(roomId, hostId);

  const refreshQueue = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["room-queue", roomId] });
    void queryClient.invalidateQueries({
      queryKey: ["host-recent-played", roomId],
    });
  }, [queryClient, roomId]);

  const importPlaylistTracks = async (
    tracks: NormalizedTrack[]
  ): Promise<number> => {
    if (clearQueuePromiseRef.current) {
      await clearQueuePromiseRef.current;
    }
    await queryClient.cancelQueries({ queryKey: ["room-queue", roomId] });

    const insertedItems = await hostImportPlaylistToQueue(
      roomId,
      tracks,
      existingTrackIds
    );

    if (insertedItems.length > 0) {
      queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
        const base = prev ?? EMPTY_SNAPSHOT;
        const knownIds = new Set(base.queued.map((i) => i.id));
        const fresh = insertedItems.filter((i) => !knownIds.has(i.id));
        return {
          ...base,
          queued: sortQueuedItems([...base.queued, ...fresh]),
        };
      });
    }

    return insertedItems.length;
  };

  const addSingleTrack = async (track: NormalizedTrack): Promise<void> => {
    if (clearQueuePromiseRef.current) {
      await clearQueuePromiseRef.current;
    }
    await queryClient.cancelQueries({ queryKey: ["room-queue", roomId] });

    // Inserción optimista (0ms) arriba de la cola con voto inicial del anfitrión
    const tempId = `temp-${track.externalTrackId}-${Date.now()}`;
    const optimisticItem: QueueItem = {
      id: tempId,
      roomId,
      sessionId: null,
      provider: track.provider,
      externalTrackId: track.externalTrackId,
      trackUri: track.uri ?? null,
      title: track.title.slice(0, 140),
      artist: track.artist.slice(0, 140),
      coverUrl: track.coverUrl ?? null,
      durationMs: Math.max(0, track.durationMs ?? 0),
      bpm: track.bpm ?? null,
      requestedByGuestId: null,
      requestedByName: null,
      status: "queued",
      voteCount: 1,
      shuffleOrder: Math.random(),
      createdAt: new Date().toISOString(),
      playedAt: null,
      hasVoted: true,
    };

    queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
      const base = prev ?? EMPTY_SNAPSHOT;
      if (base.queued.some((i) => i.externalTrackId === track.externalTrackId)) {
        return base;
      }
      return {
        ...base,
        queued: sortQueuedItems([...base.queued, optimisticItem]),
      };
    });

    try {
      const inserted = await hostAddTrackToQueue(roomId, track, "queued");
      const voteResult = await toggleTrackVoteClient({
        queueItemId: inserted.id,
        guestId: hostId,
      }).catch(() => ({ voted: false, voteCount: inserted.voteCount }));

      const confirmedItem: QueueItem = {
        ...inserted,
        hasVoted: voteResult.voted,
        voteCount: voteResult.voteCount,
      };

      queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
        const base = prev ?? EMPTY_SNAPSHOT;
        const withoutTemp = base.queued.filter(
          (i) => i.id !== tempId && i.id !== confirmedItem.id
        );
        return {
          ...base,
          queued: sortQueuedItems([...withoutTemp, confirmedItem]),
        };
      });
    } catch (err) {
      queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) =>
        prev
          ? { ...prev, queued: prev.queued.filter((i) => i.id !== tempId) }
          : prev
      );
      throw err;
    }
  };

  const playSingleTrackNow = async (track: NormalizedTrack): Promise<void> => {
    const inserted = await hostAddTrackToQueue(roomId, track, "queued");
    await onPlayQueueItemNow(inserted);
    refreshQueue();
  };

  const shuffleQueue = () => {
    void queryClient.cancelQueries({ queryKey: ["room-queue", roomId] });
    // Mezcla optimista (0ms) en memoria mientras se guarda el nuevo orden aleatorio en DB
    queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
      if (!prev) return prev;
      const reshuffled = prev.queued.map((item) => ({
        ...item,
        shuffleOrder: Math.random(),
      }));
      return {
        ...prev,
        queued: sortQueuedItems(reshuffled),
      };
    });
    void hostShuffleQueue(roomId).finally(refreshQueue);
  };

  const clearQueue = () => {
    const includePlaying = !isCurrentlyPlaying;
    void queryClient.cancelQueries({ queryKey: ["room-queue", roomId] });

    queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        queued: [],
        nowPlaying: includePlaying ? null : prev.nowPlaying,
      };
    });

    if (includePlaying) {
      onPlaybackCleared();
    }

    clearQueuePromiseRef.current = hostClearQueue(
      roomId,
      includePlaying
    ).finally(() => {
      clearQueuePromiseRef.current = null;
    });
  };

  const approveItem = (itemId: string) => {
    void queryClient.cancelQueries({ queryKey: ["room-queue", roomId] });
    queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
      if (!prev) return prev;
      const target = prev.pendingApproval.find((i) => i.id === itemId);
      if (!target) return prev;
      return {
        ...prev,
        pendingApproval: prev.pendingApproval.filter((i) => i.id !== itemId),
        queued: sortQueuedItems([...prev.queued, { ...target, status: "queued" }]),
      };
    });
    void hostApproveQueueItem(itemId).finally(refreshQueue);
  };

  const removeItem = (itemId: string) => {
    void queryClient.cancelQueries({ queryKey: ["room-queue", roomId] });
    queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        queued: prev.queued.filter((i) => i.id !== itemId),
        pendingApproval: prev.pendingApproval.filter((i) => i.id !== itemId),
      };
    });
    void hostRemoveQueueItem(itemId).finally(refreshQueue);
  };

  const requeueItem = (itemId: string) => {
    void queryClient.cancelQueries({ queryKey: ["room-queue", roomId] });
    const recent =
      queryClient.getQueryData<QueueItem[]>(["host-recent-played", roomId]) ??
      [];
    const target = recent.find((item) => item.id === itemId);
    if (target) {
      queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
        const base = prev ?? EMPTY_SNAPSHOT;
        if (base.queued.some((i) => i.id === target.id)) return base;
        return {
          ...base,
          queued: sortQueuedItems([
            ...base.queued,
            { ...target, status: "queued", shuffleOrder: Math.random() },
          ]),
        };
      });
    }
    void hostRequeueTrack(itemId).finally(refreshQueue);
  };

  return {
    importPlaylistTracks,
    addSingleTrack,
    playSingleTrackNow,
    shuffleQueue,
    clearQueue,
    approveItem,
    removeItem,
    requeueItem,
  };
};
