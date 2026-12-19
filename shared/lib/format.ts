export const formatDurationMs = (durationMs?: number | null): string => {
  if (!durationMs || !Number.isFinite(durationMs) || durationMs <= 0) {
    return "00:00";
  }

  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

export const formatVoteCount = (votes?: number | null): string => {
  const safeVotes = typeof votes === "number" && Number.isFinite(votes) ? votes : 0;
  return safeVotes > 0 ? `+${safeVotes}` : `${safeVotes}`;
};

export const normalizePinCode = (raw?: string | null): string => {
  return (raw ?? "").replace(/\D/g, "").slice(0, 6);
};
