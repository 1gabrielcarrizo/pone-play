"use client";

import { useCallback, useEffect, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { PlaybackState } from "@/features/player/types";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";

export interface PlaybackBroadcastSnapshot {
  trackId: string;
  title?: string;
  artist?: string;
  coverUrl?: string | null;
  progressMs: number;
  durationMs: number;
  isPlaying: boolean;
}

/**
 * Sincroniza pista actual, portada, progreso y Play/Pausa del anfitrión hacia
 * Vista TV e Invitados mediante Supabase Realtime Broadcast (<100ms, sin DB writes).
 */
export const useHostPlaybackBroadcast = (
  roomId: string,
  rawPlayback: PlaybackState | null
) => {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const latestRef = useRef<PlaybackBroadcastSnapshot | null>(null);

  useEffect(() => {
    if (!roomId) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`room-playback-${roomId}`)
      .on("broadcast", { event: "request_playback_sync" }, () => {
        const snapshot = latestRef.current;
        if (!snapshot) return;
        void channel.send({
          type: "broadcast",
          event: "playback_sync",
          payload: { ...snapshot, sentAt: Date.now() },
        });
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [roomId]);

  useEffect(() => {
    const currentTrack = rawPlayback?.currentTrack;
    if (!currentTrack || !rawPlayback) {
      latestRef.current = null;
      return;
    }

    const snapshot: PlaybackBroadcastSnapshot = {
      trackId: currentTrack.externalTrackId,
      title: currentTrack.title,
      artist: currentTrack.artist,
      coverUrl: currentTrack.coverUrl ?? null,
      progressMs: rawPlayback.progressMs,
      durationMs: rawPlayback.durationMs,
      isPlaying: rawPlayback.isPlaying,
    };
    latestRef.current = snapshot;

    void channelRef.current?.send({
      type: "broadcast",
      event: "playback_sync",
      payload: { ...snapshot, sentAt: Date.now() },
    });
  }, [
    rawPlayback,
    rawPlayback?.currentTrack,
    rawPlayback?.progressMs,
    rawPlayback?.durationMs,
    rawPlayback?.isPlaying,
  ]);

  const broadcastPatch = useCallback(
    (patch: Partial<Pick<PlaybackBroadcastSnapshot, "progressMs" | "isPlaying">>) => {
      if (!latestRef.current) return;
      const next = { ...latestRef.current, ...patch };
      latestRef.current = next;
      void channelRef.current?.send({
        type: "broadcast",
        event: "playback_sync",
        payload: { ...next, sentAt: Date.now() },
      });
    },
    []
  );

  const broadcastTrackStart = useCallback(
    (snapshot: PlaybackBroadcastSnapshot) => {
      latestRef.current = snapshot;
      void channelRef.current?.send({
        type: "broadcast",
        event: "playback_sync",
        payload: { ...snapshot, sentAt: Date.now() },
      });
    },
    []
  );

  const notifyPlaybackCleared = useCallback(() => {
    latestRef.current = null;
    void channelRef.current?.send({
      type: "broadcast",
      event: "playback_cleared",
      payload: {},
    });
  }, []);

  return {
    broadcastPatch,
    broadcastTrackStart,
    notifyPlaybackCleared,
  };
};
