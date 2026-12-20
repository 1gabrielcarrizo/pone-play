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

    const inserted = await hostAddTrackToQueue(roomId, track, "queued");
    // Suma voto inicial del anfitrión para subir sobre playlists de 0 votos
    const voteResult = await toggleTrackVoteClient({
      queueItemId: inserted.id,
      guestId: hostId,
    }).catch(() => ({ voted: false, voteCount: inserted.voteCount }));

    const prioritizedItem: QueueItem = {
      ...inserted,
      hasVoted: voteResult.voted,
      voteCount: voteResult.voteCount,
    };

    queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
      const base = prev ?? EMPTY_SNAPSHOT;
      if (base.queued.some((i) => i.id === prioritizedItem.id)) {
        return base;
      }
      return {
        ...base,
        queued: sortQueuedItems([...base.queued, prioritizedItem]),
      };
    });
  };

  const playSingleTrackNow = async (track: NormalizedTrack): Promise<void> => {
    const inserted = await hostAddTrackToQueue(roomId, track, "queued");
    await onPlayQueueItemNow(inserted);
    refreshQueue();
  };

  const shuffleQueue = () => {
    void hostShuffleQueue(roomId).then(refreshQueue);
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
    queryClient.setQueryData<RoomQueueSnapshot>(queueKey, (prev) => {
      if (!prev) return prev;
      const target = prev.pendingApproval.find((i) => i.id === itemId);
      if (!target) return prev;
      return {
        ...prev,
        pendingApproval: prev.pendingApproval.filter((i) => i.id !== itemId),
        queued: [...prev.queued, { ...target, status: "queued" }],
      };
    });
    void hostApproveQueueItem(itemId).finally(refreshQueue);
  };

  const removeItem = (itemId: string) => {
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
    void hostRequeueTrack(itemId).then(refreshQueue);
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
