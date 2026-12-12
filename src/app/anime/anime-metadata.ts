import { notFound } from "next/navigation";
import { cache } from "react";
import { fetchMediaById } from "@/services/anilist-graphql";
import type { AniListMedia } from "@/types/anilist";
import { parsePositiveInteger } from "@/utils/anime";

const fetchAnimeMetadata = cache(
  async (id: number): Promise<AniListMedia | null | undefined> => {
    try {
      return await fetchMediaById(
        id,
        `externalLinks { site url type } tags { name category rank isAdult }`,
      );
    } catch {
      return undefined;
    }
  },
);

export async function resolveAnimeRoute(rawId: string) {
  const id = parsePositiveInteger(rawId);
  if (id === null || id > 2_147_483_647) notFound();

  const media = await fetchAnimeMetadata(id);
  if (media === null) notFound();

  return {
    id,
    title: media?.title?.english || media?.title?.romaji || `Anime #${id}`,
    description: media?.description,
    media: media ?? null,
    image:
      media?.coverImage?.extraLarge ||
      media?.coverImage?.large ||
      "/og-image.png",
  };
}
