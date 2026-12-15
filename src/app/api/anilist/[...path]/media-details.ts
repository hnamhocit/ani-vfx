import { NextResponse } from "next/server";
import type { AniListMedia, AniListMediaForSeasons } from "@/types/anilist";
import {
  fetchMediaById,
  MEDIA_CARD_FIELDS,
  queryAniList,
  RELATION_NODE_FIELDS,
} from "./graphql";
import { buildEpisodesFromMedia, type EpisodeMedia } from "./media-episodes";
import { resolveFranchiseRelations } from "./media-relations";

const CACHE_5M = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
};

export async function getFull(id: number) {
  const media = await fetchMediaById(
    id,
    "externalLinks { site url type } tags { name category rank isAdult }",
  );
  if (!media) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ data: media }, { headers: CACHE_5M });
}

interface BundleMedia extends AniListMedia {
  streamingEpisodes?: EpisodeMedia["streamingEpisodes"];
  relations?: AniListMediaForSeasons["relations"];
  type?: "ANIME" | "MANGA" | null;
}

export async function getAnimeBundle(
  id: number,
  view: "detail" | "watch" = "detail",
) {
  const detailOnlyFields =
    view === "detail"
      ? `
        characters(sort: [ROLE, RELEVANCE, ID], perPage: 18) {
          edges {
            role
            node {
              id
              name { full }
              image { large }
              favourites
            }
            voiceActors(language: JAPANESE, sort: [RELEVANCE, ID]) {
              id
              name { full }
              languageV2
              image { large }
            }
          }
        }
        staff(sort: [RELEVANCE, ID], perPage: 25) {
          edges { role node { id name { full native } image { large } siteUrl } }
        }
      `
      : "";

  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        ${MEDIA_CARD_FIELDS}
        type
        externalLinks { site url type }
        tags { name category rank isAdult }
        streamingEpisodes { title }
        recommendations(sort: [RATING_DESC], perPage: 15) {
          nodes {
            rating
            mediaRecommendation {
              ${MEDIA_CARD_FIELDS}
            }
          }
        }
        relations {
          edges {
            relationType
            node { ${RELATION_NODE_FIELDS} }
          }
        }
        ${detailOnlyFields}
      }
    }
  `;

  const result = await queryAniList<{ Media: BundleMedia | null }>(query, {
    id,
  });
  const media = result?.Media;
  if (!media) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const episodes = buildEpisodesFromMedia(id, media);
  const seedForRelations: AniListMediaForSeasons = {
    id: media.id,
    title: media.title ?? {},
    type: media.type ?? "ANIME",
    coverImage: {
      medium: media.coverImage?.large ?? media.coverImage?.extraLarge,
      large: media.coverImage?.large ?? media.coverImage?.extraLarge,
    },
    format: media.format,
    episodes: media.episodes,
    status: media.status,
    seasonYear: media.seasonYear,
    startDate: media.startDate,
    relations: media.relations ?? { edges: [] },
  };
  const relations = await resolveFranchiseRelations(id, seedForRelations);

  return NextResponse.json(
    {
      data: {
        anime: media,
        episodes,
        recommendations: media.recommendations ?? { nodes: [] },
        relations,
        ...(view === "detail"
          ? {
              characters: media.characters ?? { edges: [] },
              productionStaff: media.staff ?? { edges: [] },
            }
          : {}),
      },
    },
    { headers: CACHE_5M },
  );
}

export async function getVideos(id: number) {
  const media = await fetchMediaById(id);

  if (!media) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const ytId = media.trailer?.site === "youtube" ? media.trailer.id : null;

  return NextResponse.json(
    {
      data: {
        promo: ytId
          ? [
              {
                title: `${media.title?.romaji ?? ""} Official Trailer`,
                trailer: {
                  youtube_id: ytId,
                  url: `https://www.youtube.com/watch?v=${ytId}`,
                  embed_url: `https://www.youtube.com/embed/${ytId}?autoplay=1`,
                },
              },
            ]
          : [],
        episodes: [],
        music_videos: [],
      },
    },
    { headers: CACHE_5M },
  );
}

export async function getCharacters(id: number) {
  const media = await fetchMediaById(
    id,
    `
    characters(sort: [ROLE, RELEVANCE, ID], perPage: 18) {
      edges {
        role
        node {
          id
          name { full }
          image { large }
          favourites
        }
        voiceActors(language: JAPANESE, sort: [RELEVANCE, ID]) {
          id
          name { full }
          languageV2
          image { large }
        }
      }
    }
    `,
  );

  if (!media) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(
    { data: media.characters ?? { edges: [] } },
    { headers: CACHE_5M },
  );
}

export async function getRecommendations(id: number) {
  const media = await fetchMediaById(
    id,
    `
    recommendations(sort: [RATING_DESC], perPage: 15) {
      nodes {
        rating
        mediaRecommendation {
          ${MEDIA_CARD_FIELDS}
        }
      }
    }
    `,
  );

  if (!media) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(
    { data: media.recommendations ?? { nodes: [] } },
    { headers: CACHE_5M },
  );
}

export async function getProductionStaff(id: number) {
  const media = await fetchMediaById(
    id,
    `staff(sort: [RELEVANCE, ID], perPage: 25) {
      edges { role node { id name { full native } image { large } siteUrl } }
    }`,
  );
  if (!media) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(
    { data: media.staff ?? { edges: [] } },
    { headers: CACHE_5M },
  );
}

export async function getAnimeThemes(malId: number) {
  try {
    const response = await fetch(
      `https://api.jikan.moe/v4/anime/${malId}/themes`,
      {
        headers: { Accept: "application/json" },
        next: { revalidate: 86_400 },
        signal: AbortSignal.timeout(6_000),
      },
    );
    if (response.status === 429) {
      return NextResponse.json(
        { error: "Jikan rate limited" },
        { status: 429, headers: { "Retry-After": "2" } },
      );
    }
    if (!response.ok) {
      return NextResponse.json(
        { error: "Anime theme data is unavailable" },
        { status: 502 },
      );
    }
    const payload = (await response.json()) as {
      data?: { openings?: string[] | null; endings?: string[] | null } | null;
    };
    return NextResponse.json(
      {
        data: {
          openings: payload.data?.openings ?? [],
          endings: payload.data?.endings ?? [],
        },
        source: "Jikan",
      },
      {
        headers: {
          "Cache-Control":
            "public, s-maxage=86400, stale-while-revalidate=86400",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Anime theme data is unavailable" },
      { status: 502 },
    );
  }
}
