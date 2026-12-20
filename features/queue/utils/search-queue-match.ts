import type { QueueItem } from "@/features/queue/types";
import type { NormalizedTrack } from "@/shared/types/domain";

/**
 * Normaliza texto eliminando tildes, signos y sufijos entre paréntesis/corchetes
 * para emparejar canciones aunque Spotify devuelva otro ID (ej. versión álbum vs single).
 */
export const normalizeSearchText = (raw: string): string =>
  raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const buildTrackSignature = (title: string, artist: string): string => {
  const normTitle = normalizeSearchText(title);
  const firstArtist = normalizeSearchText(artist.split(",")[0] ?? artist);
  return `${normTitle}::${firstArtist}`;
};

export interface MergedSearchResult {
  track: NormalizedTrack;
  queuedMatch: QueueItem | null;
}

const queueItemToTrack = (item: QueueItem): NormalizedTrack => ({
  provider: item.provider,
  externalTrackId: item.externalTrackId,
  title: item.title,
  artist: item.artist,
  coverUrl: item.coverUrl,
  durationMs: item.durationMs,
  bpm: item.bpm,
  uri: item.trackUri,
});

/**
 * Prioriza al principio las canciones que YA están en la cola de la sala y coinciden
 * con lo que se escribió, y luego agrega los resultados del catálogo de Spotify
 * deduplicados por ID o por título + artista principal.
 */
export const mergeQueueAndSpotifyResults = (
  rawQuery: string,
  queuedItems: readonly QueueItem[],
  spotifyTracks: readonly NormalizedTrack[]
): MergedSearchResult[] => {
  const normQuery = normalizeSearchText(rawQuery);
  const queryWords = normQuery.split(" ").filter((w) => w.length >= 2);

  const byExternalId = new Map<string, QueueItem>();
  const bySignature = new Map<string, QueueItem>();
  for (const item of queuedItems) {
    byExternalId.set(item.externalTrackId, item);
    bySignature.set(buildTrackSignature(item.title, item.artist), item);
  }

  const results: MergedSearchResult[] = [];
  const usedQueueIds = new Set<string>();
  const usedSignatures = new Set<string>();

  // 1. Coincidencias locales en la cola actual (aparecen primero)
  if (queryWords.length > 0) {
    const localMatches = queuedItems.filter((item) => {
      const haystack = normalizeSearchText(`${item.title} ${item.artist}`);
      return queryWords.every((word) => haystack.includes(word));
    });

    for (const item of localMatches.slice(0, 6)) {
      usedQueueIds.add(item.id);
      usedSignatures.add(buildTrackSignature(item.title, item.artist));
      results.push({
        track: queueItemToTrack(item),
        queuedMatch: item,
      });
    }
  }

  // 2. Resultados del catálogo de Spotify (emparejando también por título + artista)
  for (const track of spotifyTracks) {
    const sig = buildTrackSignature(track.title, track.artist);
    const matchedItem =
      byExternalId.get(track.externalTrackId) ?? bySignature.get(sig) ?? null;

    if (matchedItem && usedQueueIds.has(matchedItem.id)) {
      continue;
    }
    if (usedSignatures.has(sig)) {
      continue;
    }

    if (matchedItem) {
      usedQueueIds.add(matchedItem.id);
    }
    usedSignatures.add(sig);

    results.push({
      track,
      queuedMatch: matchedItem,
    });
  }

  return results;
};
