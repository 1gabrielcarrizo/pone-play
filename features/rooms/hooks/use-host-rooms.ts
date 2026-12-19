"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CreateRoomInput,
  UpdateRoomValues,
} from "@/features/rooms/schemas/room-schema";
import {
  createRoomClient,
  deleteRoomClient,
  fetchHostRoomsClient,
  updateRoomClient,
  uploadRoomLogoClient,
} from "@/features/rooms/services/rooms-client";
import type { Room } from "@/features/rooms/types";

export const hostRoomsQueryKey = (hostId: string) =>
  ["host-rooms", hostId] as const;

export const useHostRooms = (hostId: string, initialData: Room[]) =>
  useQuery({
    queryKey: hostRoomsQueryKey(hostId),
    queryFn: () => fetchHostRoomsClient(hostId),
    initialData,
  });

export const useCreateRoomMutation = (hostId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateRoomInput) => createRoomClient(hostId, input),
    onSuccess: (createdRoom) => {
      queryClient.setQueryData<Room[]>(hostRoomsQueryKey(hostId), (prev) => [
        createdRoom,
        ...(prev ?? []),
      ]);
    },
  });
};

export const useUpdateRoomMutation = (hostId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      roomId,
      changes,
    }: {
      roomId: string;
      changes: UpdateRoomValues;
    }) => updateRoomClient(roomId, changes),
    onMutate: async ({ roomId, changes }) => {
      const key = hostRoomsQueryKey(hostId);
      await queryClient.cancelQueries({ queryKey: key });
      const previousRooms = queryClient.getQueryData<Room[]>(key);

      queryClient.setQueryData<Room[]>(key, (current) =>
        (current ?? []).map((room) =>
          room.id === roomId ? { ...room, ...changes } : room
        )
      );

      return { previousRooms };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousRooms) {
        queryClient.setQueryData(
          hostRoomsQueryKey(hostId),
          context.previousRooms
        );
      }
    },
    onSuccess: (updatedRoom) => {
      queryClient.setQueryData<Room[]>(hostRoomsQueryKey(hostId), (current) =>
        (current ?? []).map((room) =>
          room.id === updatedRoom.id ? updatedRoom : room
        )
      );
    },
  });
};

export const useDeleteRoomMutation = (hostId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (roomId: string) => deleteRoomClient(roomId),
    onSuccess: (_data, deletedRoomId) => {
      queryClient.setQueryData<Room[]>(hostRoomsQueryKey(hostId), (current) =>
        (current ?? []).filter((room) => room.id !== deletedRoomId)
      );
    },
  });
};

export const useUploadRoomLogoMutation = (hostId: string) => {
  const updateRoom = useUpdateRoomMutation(hostId);

  return useMutation({
    mutationFn: async ({ roomId, file }: { roomId: string; file: File }) => {
      const publicUrl = await uploadRoomLogoClient(hostId, roomId, file);
      return updateRoom.mutateAsync({ roomId, changes: { logoUrl: publicUrl } });
    },
  });
};
