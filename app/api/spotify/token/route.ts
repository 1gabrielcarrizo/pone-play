import { NextResponse } from "next/server";
import { getAuthenticatedHostSpotifyToken } from "@/features/player/adapters/spotify-host-server";

export async function GET() {
  try {
    const { accessToken } = await getAuthenticatedHostSpotifyToken();
    return NextResponse.json(
      { accessToken },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    const status =
      code === "UNAUTHORIZED" ||
      code === "SPOTIFY_NOT_CONNECTED" ||
      code === "SPOTIFY_REAUTH_REQUIRED"
        ? 401
        : 500;

    return NextResponse.json(
      { error: "Reconecta tu cuenta de Spotify para usar el reproductor web." },
      { status }
    );
  }
}
