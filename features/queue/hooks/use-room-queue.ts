"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelOwnRequestClient,
  fetchRoomQueueClient,
  submitTrackRequestClient,
  toggleTrackVoteClient,
  type RoomQueueSnapshot,
} from "@/features/queue/services/queue-client";
import { sortQueuedItems } from "@/features/queue/utils/queue-mapper";
import { useOnlineStatus } from "@/shared/hooks/use-online-status";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";
import type { NormalizedTrack } from "@/shared/types/domain";

export const roomQueueQueryKey = (roomId: string, guestId?: string | null) =>
  ["room-queue", roomId, guestId ?? "anon"] as const;

export const useRoomQueue = (roomId: string, guestId?: string | null) => {
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();
  const [realtimeStatus, setRealtimeStatus] = useState<
    "connecting" | "connected" | "reconnecting"
  >("connecting");

  const query = useQuery({
    queryKey: roomQueueQueryKey(roomId, guestId),
    queryFn: () => fetchRoomQueueClient(roomId, guestId),
    enabled: Boolean(roomId),
  });

  useEffect(() => {
    if (!roomId) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    let debounceTimer: number | null = null;
    const invalidateQueue = () => {
      // Agrupa ráfagas de eventos Realtime (ej. importar o vaciar 50+ temas) en 1 solo refetch
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void queryClient.invalidateQueries({
          queryKey: ["room-queue", roomId],
        });
      }, 180);
    };

    const channel = supabase
      .channel(`room-queue-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "queue_items",
          filter: `room_id=eq.${roomId}`,
        },
        invalidateQueue
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "queue_votes",
          filter: `room_id=eq.${roomId}`,
        },
        invalidateQueue
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("connected");
          return;
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRealtimeStatus("reconnecting");
        }
      });

    return () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      void supabase.removeChannel(channel);
    };
  }, [roomId, queryClient]);

  useEffect(() => {
    if (isOnline && roomId) {
      void queryClient.invalidateQueries({
        queryKey: ["room-queue", roomId],
      });
    }
  }, [isOnline, roomId, queryClient]);

  return {
    ...query,
    realtimeStatus,
    isReconnecting: !isOnline || realtimeStatus === "reconnecting",
  };
};

export const useToggleVoteMutation = (
  roomId: string,
  guestId: string | null
) => {
  const queryClient = useQueryClient();
  const voteMutationKey = ["toggle-vote", roomId] as const;

  return useMutation({
    mutationKey: voteMutationKey,
    mutationFn: (queueItemId: string) => {
      if (!guestId) {
        throw new Error("Identidad de invitado no disponible.");
      }
      return toggleTrackVoteClient({ queueItemId, guestId });
    },
    onMutate: async (queueItemId) => {
      const key = roomQueueQueryKey(roomId, guestId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<RoomQueueSnapshot>(key);

      queryClient.setQueryData<RoomQueueSnapshot>(key, (prev) => {
        if (!prev) return prev;
        const updatedQueued = sortQueuedItems(
          prev.queued.map((item) => {
            if (item.id !== queueItemId) {
              return item;
            }
            const nextVoted = !item.hasVoted;
            const nextCount = Math.max(
              0,
              item.voteCount + (nextVoted ? 1 : -1)
            );
            return {
              ...item,
              hasVoted: nextVoted,
              voteCount: nextCount,
            };
          })
        );

        return {
          ...prev,
          queued: updatedQueued,
        };
      });

      return { previous };
    },
    onError: (_error, _queueItemId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          roomQueueQueryKey(roomId, guestId),
          context.previous
        );
      }
    },
    onSettled: () => {
      // Solo refresca cuando termina el último voto en vuelo para evitar parpadeos en clics rápidos
      if (queryClient.isMutating({ mutationKey: voteMutationKey }) <= 1) {
        void queryClient.invalidateQueries({
          queryKey: ["room-queue", roomId],
        });
      }
    },
  });
};

export const useSubmitRequestMutation = (
  roomId: string,
  guestId: string | null
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      track,
      guestName,
    }: {
      track: NormalizedTrack;
      guestName: string;
    }) => {
      if (!guestId) {
        throw new Error("Identidad de invitado no disponible.");
      }
      return submitTrackRequestClient({
        roomId,
        guestId,
        guestName,
        track,
      });
    },
    onSuccess: (createdItem) => {
      const key = roomQueueQueryKey(roomId, guestId);
      queryClient.setQueryData<RoomQueueSnapshot>(key, (prev) => {
        if (!prev) {
          return prev;
        }
        if (createdItem.status === "pending_approval") {
          return {
            ...prev,
            pendingApproval: [...prev.pendingApproval, createdItem],
          };
        }
        return {
          ...prev,
          queued: sortQueuedItems([...prev.queued, createdItem]),
        };
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ["room-queue", roomId],
      });
    },
  });
};

export const useCancelRequestMutation = (
  roomId: string,
  guestId: string | null
) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (queueItemId: string) => {
      if (!guestId) {
        throw new Error("Identidad de invitado no disponible.");
      }
      return cancelOwnRequestClient({ queueItemId, guestId });
    },
    onMutate: async (queueItemId) => {
      const key = roomQueueQueryKey(roomId, guestId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<RoomQueueSnapshot>(key);

      queryClient.setQueryData<RoomQueueSnapshot>(key, (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          queued: prev.queued.filter((item) => item.id !== queueItemId),
          pendingApproval: prev.pendingApproval.filter(
            (item) => item.id !== queueItemId
          ),
        };
      });

      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(
          roomQueueQueryKey(roomId, guestId),
          context.previous
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ["room-queue", roomId],
      });
    },
  });
};
