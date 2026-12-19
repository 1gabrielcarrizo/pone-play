import { getSpotifyServerEnv } from "@/shared/lib/env";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";

interface HostCredentialRow {
  user_id: string;
  access_token: string;
  refresh_token: string | null;
  expires_at: string;
}

const REFRESH_BUFFER_MS = 2 * 60 * 1000;

const refreshSpotifyUserToken = async (
  userId: string,
  refreshToken: string
): Promise<string> => {
  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET } = getSpotifyServerEnv();
  const basicAuth = Buffer.from(
    `${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("SPOTIFY_REAUTH_REQUIRED");
  }

  const data = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };

  if (!data.access_token) {
    throw new Error("SPOTIFY_REAUTH_REQUIRED");
  }

  const expiresAt = new Date(
    Date.now() + (data.expires_in ?? 3600) * 1000
  ).toISOString();

  const supabase = await createSupabaseServerClient();
  const updatePayload: {
    access_token: string;
    expires_at: string;
    refresh_token?: string;
  } = {
    access_token: data.access_token,
    expires_at: expiresAt,
  };

  if (data.refresh_token) {
    updatePayload.refresh_token = data.refresh_token;
  }

  await supabase
    .from("host_music_credentials")
    .update(updatePayload)
    .eq("user_id", userId);

  return data.access_token;
};

export const getAuthenticatedHostSpotifyToken = async (): Promise<{
  userId: string;
  accessToken: string;
  refreshToken: string | null;
}> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("UNAUTHORIZED");
  }

  const { data: cred, error: credError } = await supabase
    .from("host_music_credentials")
    .select("user_id, access_token, refresh_token, expires_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (credError || !cred) {
    throw new Error("SPOTIFY_NOT_CONNECTED");
  }

  const row = cred as HostCredentialRow;
  const expiresAtMs = new Date(row.expires_at).getTime();

  if (
    row.refresh_token &&
    (!Number.isFinite(expiresAtMs) ||
      Date.now() + REFRESH_BUFFER_MS >= expiresAtMs)
  ) {
    const freshToken = await refreshSpotifyUserToken(user.id, row.refresh_token);
    return {
      userId: user.id,
      accessToken: freshToken,
      refreshToken: row.refresh_token,
    };
  }

  return {
    userId: user.id,
    accessToken: row.access_token,
    refreshToken: row.refresh_token,
  };
};

export const spotifyHostApiFetch = async (
  endpoint: string,
  init: RequestInit = {}
): Promise<Response> => {
  const { userId, accessToken, refreshToken } =
    await getAuthenticatedHostSpotifyToken();

  const doRequest = (token: string) =>
    fetch(`https://api.spotify.com/v1${endpoint}`, {
      ...init,
      headers: {
        ...(init.headers ?? {}),
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

  let response = await doRequest(accessToken);

  if (response.status === 401 && refreshToken) {
    const freshToken = await refreshSpotifyUserToken(userId, refreshToken);
    response = await doRequest(freshToken);
  }

  return response;
};
