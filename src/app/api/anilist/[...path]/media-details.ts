import { NextResponse } from "next/server";
import { fetchMediaById, MEDIA_CARD_FIELDS } from "./graphql";

export async function getFull(id: number) {
  const media = await fetchMediaById(id, "externalLinks { site url type }");
  if (!media) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ data: media });
}

export async function getVideos(id: number) {
  const media = await fetchMediaById(id);

  if (!media) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const ytId = media.trailer?.site === "youtube" ? media.trailer.id : null;

  return NextResponse.json({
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
  });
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

  return NextResponse.json({ data: media.characters ?? { edges: [] } });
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

  return NextResponse.json({
    data: media.recommendations ?? { nodes: [] },
  });
}

export async function getProductionStaff(id: number) {
  const media = await fetchMediaById(
    id,
    `staff(sort: [RELEVANCE, ID], perPage: 25) {
      edges { role node { id name { full native } image { large } siteUrl } }
    }`,
  );
  if (!media) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data: media.staff ?? { edges: [] } });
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
    if (!response.ok) {
      return NextResponse.json(
        { error: "Anime theme data is unavailable" },
        { status: 502 },
      );
    }
    const payload = (await response.json()) as {
      data?: { openings?: string[] | null; endings?: string[] | null } | null;
    };
    return NextResponse.json({
      data: {
        openings: payload.data?.openings ?? [],
        endings: payload.data?.endings ?? [],
      },
      source: "Jikan",
    });
  } catch {
    return NextResponse.json(
      { error: "Anime theme data is unavailable" },
      { status: 502 },
    );
  }
}
