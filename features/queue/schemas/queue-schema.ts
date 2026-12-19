import { z } from "zod";

export const submitTrackRequestSchema = z.object({
  roomId: z.string().uuid("ID de sala inválido."),
  guestId: z.string().uuid("ID de invitado inválido."),
  guestName: z.string().trim().max(32).optional().default(""),
  track: z.object({
    provider: z.enum(["spotify", "youtube"]),
    externalTrackId: z.string().trim().min(1),
    uri: z.string().nullable().optional(),
    title: z.string().trim().min(1).max(140),
    artist: z.string().trim().min(1).max(140),
    coverUrl: z.string().nullable().optional(),
    durationMs: z.number().int().min(0).default(0),
    bpm: z.number().int().min(40).max(260).nullable().optional(),
  }),
});

export const toggleVoteSchema = z.object({
  queueItemId: z.string().uuid("ID de canción inválido."),
  guestId: z.string().uuid("ID de invitado inválido."),
});

export const cancelOwnRequestSchema = z.object({
  queueItemId: z.string().uuid("ID de canción inválido."),
  guestId: z.string().uuid("ID de invitado inválido."),
});

export type SubmitTrackRequestInput = z.input<typeof submitTrackRequestSchema>;
export type ToggleVoteInput = z.infer<typeof toggleVoteSchema>;
export type CancelOwnRequestInput = z.infer<typeof cancelOwnRequestSchema>;
