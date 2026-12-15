import { useCallback, useState } from "react";
import type { InitialAnimeList } from "@/services/anilist-server";
import type { AniListMedia } from "@/types/anilist";

export function useHomeAnimeList(
  fetchList: () => Promise<{ data: AniListMedia[] }>,
  errorMessage: string,
  initialList: InitialAnimeList,
) {
  const [items, setItems] = useState<AniListMedia[]>(initialList.data);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialList.error);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { data } = await fetchList();
      setItems(data || []);
    } catch {
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [fetchList, errorMessage]);

  return { items, isLoading, error, reload };
}
