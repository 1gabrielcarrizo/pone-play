"use client";

import { useQuery } from "@tanstack/react-query";
import { searchTracksViaApi } from "@/features/queue/services/queue-client";
import { useDebounce } from "@/shared/hooks/use-debounce";

export const useTrackSearch = (rawQuery: string) => {
  const debouncedQuery = useDebounce(rawQuery.trim(), 350);

  const query = useQuery({
    queryKey: ["spotify-track-search", debouncedQuery],
    queryFn: ({ signal }) => searchTracksViaApi(debouncedQuery, signal),
    enabled: debouncedQuery.length >= 2,
    staleTime: 60_000,
    retry: 0,
  });

  return {
    ...query,
    debouncedQuery,
    isDebouncing:
      rawQuery.trim().length >= 2 && rawQuery.trim() !== debouncedQuery,
  };
};
