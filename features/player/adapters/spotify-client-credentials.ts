import { getSpotifyServerEnv } from "@/shared/lib/env";

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

const TOKEN_REFRESH_BUFFER_MS = 60_000;
let cachedAppToken: CachedToken | null = null;

export const getSpotifyAppAccessToken = async (): Promise<string> => {
  if (
    cachedAppToken &&
    Date.now() + TOKEN_REFRESH_BUFFER_MS < cachedAppToken.expiresAtMs
  ) {
    return cachedAppToken.accessToken;
  }

  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET } = getSpotifyServerEnv();
  const credentials = Buffer.from(
    `${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Error autenticando app con Spotify (${response.status}).`);
  }

  const data = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
  };

  if (!data.access_token) {
    throw new Error("Spotify no devolvió un access_token válido.");
  }

  const expiresInSeconds = data.expires_in ?? 3600;
  cachedAppToken = {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + expiresInSeconds * 1000,
  };

  return cachedAppToken.accessToken;
};
