export const SPOTIFY_OAUTH_SCOPES = [
  "user-read-email",
  "user-read-private",
  "user-read-playback-state",
  "user-modify-playback-state",
  "user-read-currently-playing",
  "user-read-playback-position",
  "streaming",
].join(" ");

export const DEFAULT_HOST_REDIRECT = "/host";

export const sanitizeNextPath = (rawPath?: string | null): string => {
  const candidate = rawPath?.trim() ?? "";
  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return DEFAULT_HOST_REDIRECT;
  }
  return candidate;
};
