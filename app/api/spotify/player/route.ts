import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { spotifyHostApiFetch } from "@/features/player/adapters/spotify-host-server";
import type { PlaybackDevice, PlaybackState } from "@/features/player/types";

interface SpotifyDeviceRaw {
  id: string | null;
  name: string;
  type: string;
  is_active: boolean;
  volume_percent: number | null;
}

interface SpotifyPlayerRaw {
  is_playing: boolean;
  progress_ms: number | null;
  device?: SpotifyDeviceRaw;
  item?: {
    id: string;
    uri: string;
    name: string;
    duration_ms: number;
    artists?: Array<{ name: string }>;
    album?: {
      name?: string;
      images?: Array<{ url: string }>;
    };
  } | null;
}

const playerActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("play"),
    trackUri: z.string().min(1).optional(),
    deviceId: z.string().min(1).optional(),
  }),
  z.object({
    action: z.literal("pause"),
    deviceId: z.string().min(1).optional(),
  }),
  z.object({
    action: z.literal("next"),
    deviceId: z.string().min(1).optional(),
  }),
  z.object({
    action: z.literal("previous"),
    deviceId: z.string().min(1).optional(),
  }),
  z.object({
    action: z.literal("seek"),
    positionMs: z.number().int().min(0),
    deviceId: z.string().min(1).optional(),
  }),
  z.object({
    action: z.literal("volume"),
    volumePercent: z.number().int().min(0).max(100),
    deviceId: z.string().min(1).optional(),
  }),
  z.object({
    action: z.literal("enqueue"),
    trackUri: z.string().min(1),
    deviceId: z.string().min(1).optional(),
  }),
  z.object({
    action: z.literal("transfer"),
    deviceId: z.string().min(1),
    play: z.boolean().optional().default(true),
  }),
]);

const mapAuthErrorStatus = (message: string): { status: number; error: string } => {
  if (message === "UNAUTHORIZED") {
    return { status: 401, error: "Debes iniciar sesión como anfitrión." };
  }
  if (message === "SPOTIFY_NOT_CONNECTED" || message === "SPOTIFY_REAUTH_REQUIRED") {
    return {
      status: 401,
      error: "Reconecta tu cuenta de Spotify para controlar la reproducción.",
    };
  }
  return { status: 500, error: "Error comunicando con Spotify." };
};

const deviceQuery = (deviceId?: string) =>
  deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";

export async function GET() {
  try {
    const [playerRes, devicesRes] = await Promise.all([
      spotifyHostApiFetch("/me/player"),
      spotifyHostApiFetch("/me/player/devices"),
    ]);

    let devices: PlaybackDevice[] = [];
    if (devicesRes.ok) {
      const devicesJson = (await devicesRes.json()) as {
        devices?: SpotifyDeviceRaw[];
      };
      devices = (devicesJson.devices ?? [])
        .filter((d): d is SpotifyDeviceRaw & { id: string } => Boolean(d.id))
        .map((d) => ({
          id: d.id,
          name: d.name,
          type: d.type,
          isActive: d.is_active,
          volumePercent: d.volume_percent ?? null,
        }));
    }

    if (playerRes.status === 204) {
      return NextResponse.json({ playback: null, devices });
    }

    if (!playerRes.ok) {
      return NextResponse.json(
        { playback: null, devices, error: `Spotify respondió ${playerRes.status}` },
        { status: playerRes.status === 403 ? 403 : 502 }
      );
    }

    const raw = (await playerRes.json()) as SpotifyPlayerRaw;
    const item = raw.item;

    const playback: PlaybackState = {
      provider: "spotify",
      isPlaying: Boolean(raw.is_playing),
      progressMs: raw.progress_ms ?? 0,
      durationMs: item?.duration_ms ?? 0,
      volumePercent: raw.device?.volume_percent ?? 75,
      currentTrack: item
        ? {
            provider: "spotify",
            externalTrackId: item.id,
            uri: item.uri,
            title: item.name,
            artist:
              item.artists?.map((a) => a.name).join(", ") || "Artista desconocido",
            albumName: item.album?.name ?? null,
            coverUrl:
              item.album?.images?.[1]?.url ?? item.album?.images?.[0]?.url ?? null,
            durationMs: item.duration_ms ?? 0,
            bpm: null,
          }
        : null,
      activeDevice: raw.device?.id
        ? {
            id: raw.device.id,
            name: raw.device.name,
            type: raw.device.type,
            isActive: raw.device.is_active,
            volumePercent: raw.device.volume_percent ?? null,
          }
        : null,
      updatedAt: Date.now(),
    };

    return NextResponse.json({ playback, devices });
  } catch (err) {
    const mapped = mapAuthErrorStatus(err instanceof Error ? err.message : "");
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
}

export async function POST(request: NextRequest) {
  let bodyJson: unknown;
  try {
    bodyJson = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const parsed = playerActionSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Acción inválida." },
      { status: 400 }
    );
  }

  const cmd = parsed.data;

  try {
    let res: Response;

    switch (cmd.action) {
      case "play":
        res = await spotifyHostApiFetch(`/me/player/play${deviceQuery(cmd.deviceId)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: cmd.trackUri ? JSON.stringify({ uris: [cmd.trackUri] }) : undefined,
        });
        break;
      case "pause":
        res = await spotifyHostApiFetch(`/me/player/pause${deviceQuery(cmd.deviceId)}`, {
          method: "PUT",
        });
        break;
      case "next":
        res = await spotifyHostApiFetch(`/me/player/next${deviceQuery(cmd.deviceId)}`, {
          method: "POST",
        });
        break;
      case "previous":
        res = await spotifyHostApiFetch(`/me/player/previous${deviceQuery(cmd.deviceId)}`, {
          method: "POST",
        });
        break;
      case "seek": {
        const params = new URLSearchParams({ position_ms: String(cmd.positionMs) });
        if (cmd.deviceId) params.set("device_id", cmd.deviceId);
        res = await spotifyHostApiFetch(`/me/player/seek?${params.toString()}`, {
          method: "PUT",
        });
        break;
      }
      case "volume": {
        const params = new URLSearchParams({
          volume_percent: String(cmd.volumePercent),
        });
        if (cmd.deviceId) params.set("device_id", cmd.deviceId);
        res = await spotifyHostApiFetch(`/me/player/volume?${params.toString()}`, {
          method: "PUT",
        });
        break;
      }
      case "enqueue": {
        const params = new URLSearchParams({ uri: cmd.trackUri });
        if (cmd.deviceId) params.set("device_id", cmd.deviceId);
        res = await spotifyHostApiFetch(`/me/player/queue?${params.toString()}`, {
          method: "POST",
        });
        break;
      }
      case "transfer":
        res = await spotifyHostApiFetch("/me/player", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            device_ids: [cmd.deviceId],
            play: cmd.play,
          }),
        });
        break;
    }

    if (res.status === 204 || res.ok) {
      return NextResponse.json({ ok: true });
    }

    if (res.status === 404) {
      return NextResponse.json(
        {
          error:
            "No hay un dispositivo de Spotify activo. Abre tu app oficial de Spotify (PC, celular o parlante) y dale Play una vez.",
        },
        { status: 404 }
      );
    }

    if (res.status === 403) {
      return NextResponse.json(
        {
          error:
            "Spotify requiere cuenta Premium y permisos de reproducción activos.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: `Spotify rechazó el comando (${res.status}).` },
      { status: 502 }
    );
  } catch (err) {
    const mapped = mapAuthErrorStatus(err instanceof Error ? err.message : "");
    return NextResponse.json({ error: mapped.error }, { status: mapped.status });
  }
}
