import { type NextRequest, NextResponse } from "next/server";
import {
  ANILIST_TOKEN_COOKIE,
  AniListUnauthorizedError,
  queryAniListAsUser,
} from "@/services/anilist-oauth";

interface AniListImportResponse {
  Viewer: { id: number } | null;
}

interface AniListCollectionResponse {
  MediaListCollection: {
    lists?: Array<{
      entries?: Array<{
        status: string;
        progress: number;
        score: number;
        notes?: string | null;
        updatedAt?: number | null;
        media: {
          id: number;
          title?: { romaji?: string | null; english?: string | null } | null;
          coverImage?: {
            extraLarge?: string | null;
            large?: string | null;
          } | null;
          averageScore?: number | null;
          format?: string | null;
          seasonYear?: number | null;
          episodes?: number | null;
        };
      }> | null;
    }> | null;
  } | null;
}

function mapStatus(
  status: string,
): "watching" | "completed" | "plan_to_watch" | "on_hold" | "dropped" {
  switch (status) {
    case "CURRENT":
    case "REPEATING":
      return "watching";
    case "COMPLETED":
      return "completed";
    case "PAUSED":
      return "on_hold";
    case "DROPPED":
      return "dropped";
    default:
      return "plan_to_watch";
  }
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ANILIST_TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json(
      { error: "AniList is not connected" },
      { status: 401 },
    );
  }

  try {
    const viewer = await queryAniListAsUser<AniListImportResponse>(
      token,
      `query { Viewer { id } }`,
    );
    if (!viewer.Viewer) throw new Error("AniList viewer unavailable");

    const collection = await queryAniListAsUser<AniListCollectionResponse>(
      token,
      `query ($userId: Int) {
        MediaListCollection(userId: $userId, type: ANIME) {
          lists {
            entries {
              status progress score(format: POINT_10) notes updatedAt
              media {
                id
                title { romaji english }
                coverImage { extraLarge large }
                averageScore format seasonYear episodes
              }
            }
          }
        }
      }`,
      { userId: viewer.Viewer.id },
    );

    const seen = new Set<number>();
    const items = [];
    for (const list of collection.MediaListCollection?.lists ?? []) {
      for (const entry of list.entries ?? []) {
        if (!entry.media || seen.has(entry.media.id)) continue;
        seen.add(entry.media.id);
        items.push({
          id: entry.media.id,
          title:
            entry.media.title?.romaji ||
            entry.media.title?.english ||
            "Unknown",
          titleEnglish: entry.media.title?.english ?? null,
          coverImage:
            entry.media.coverImage?.extraLarge ||
            entry.media.coverImage?.large ||
            "",
          score: entry.media.averageScore
            ? +(entry.media.averageScore / 10).toFixed(2)
            : null,
          format: entry.media.format ?? null,
          year: entry.media.seasonYear ?? null,
          episodes: entry.media.episodes ?? null,
          status: mapStatus(entry.status),
          progress: entry.progress ?? 0,
          userRating:
            entry.score >= 1 && entry.score <= 10
              ? Math.round(entry.score)
              : null,
          userNote: entry.notes?.trim() ? entry.notes.slice(0, 500) : "",
          timestamp: (entry.updatedAt ?? Math.floor(Date.now() / 1000)) * 1000,
        });
      }
    }

    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AniListUnauthorizedError) {
      const response = NextResponse.json(
        { error: "AniList session expired" },
        { status: 401 },
      );
      response.cookies.delete(ANILIST_TOKEN_COOKIE);
      return response;
    }
    return NextResponse.json(
      { error: "Could not import AniList library" },
      { status: 502 },
    );
  }
}
