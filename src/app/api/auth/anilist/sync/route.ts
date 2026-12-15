import { type NextRequest, NextResponse } from "next/server";
import {
  ANILIST_TOKEN_COOKIE,
  AniListUnauthorizedError,
  isValidOrigin,
  queryAniListAsUser,
} from "@/services/anilist-oauth";

interface MediaWithEntry {
  Media: {
    status?: string | null;
    episodes?: number | null;
    mediaListEntry?: {
      id: number;
      progress: number;
      status: string;
    } | null;
  } | null;
}

interface SavedEntry {
  SaveMediaListEntry: { id: number; progress: number; status: string } | null;
}

export async function POST(request: NextRequest) {
  if (!isValidOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 },
    );
  }

  const token = request.cookies.get(ANILIST_TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json(
      { error: "AniList is not connected" },
      { status: 401 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    mediaId?: unknown;
    progress?: unknown;
  } | null;
  const mediaId = Number(body?.mediaId);
  const progress = Number(body?.progress);
  if (
    !Number.isSafeInteger(mediaId) ||
    mediaId <= 0 ||
    !Number.isSafeInteger(progress) ||
    progress <= 0 ||
    progress > 5000
  ) {
    return NextResponse.json(
      { error: "Invalid progress data" },
      { status: 400 },
    );
  }

  try {
    // Single round-trip: Media.mediaListEntry returns null (HTTP 200) if not yet on user's list
    const current = await queryAniListAsUser<MediaWithEntry>(
      token,
      `query ($mediaId: Int) {
        Media(id: $mediaId, type: ANIME) {
          status
          episodes
          mediaListEntry { id progress status }
        }
      }`,
      { mediaId },
    );

    const media = current.Media;
    if (!media) {
      return NextResponse.json({ error: "Anime not found" }, { status: 404 });
    }

    const oldEntry = media.mediaListEntry ?? null;
    const nextProgress = Math.max(oldEntry?.progress ?? 0, progress);
    const totalSeriesEpisodes =
      media.status === "FINISHED" &&
      typeof media.episodes === "number" &&
      media.episodes > 0
        ? media.episodes
        : null;

    let nextStatus = "CURRENT";
    if (oldEntry?.status === "REPEATING") {
      nextStatus =
        totalSeriesEpisodes && nextProgress >= totalSeriesEpisodes
          ? "COMPLETED"
          : "REPEATING";
    } else if (
      oldEntry?.status === "COMPLETED" ||
      (totalSeriesEpisodes !== null && nextProgress >= totalSeriesEpisodes)
    ) {
      nextStatus = "COMPLETED";
    }

    if (
      oldEntry &&
      oldEntry.progress >= nextProgress &&
      oldEntry.status === nextStatus
    ) {
      return NextResponse.json({
        synced: true,
        unchanged: true,
        progress: nextProgress,
      });
    }

    const saved = await queryAniListAsUser<SavedEntry>(
      token,
      `mutation ($mediaId: Int, $progress: Int, $status: MediaListStatus) {
        SaveMediaListEntry(mediaId: $mediaId, progress: $progress, status: $status) {
          id progress status
        }
      }`,
      {
        mediaId,
        progress: nextProgress,
        status: nextStatus,
      },
    );
    if (!saved.SaveMediaListEntry) {
      throw new Error("AniList did not save progress");
    }
    return NextResponse.json({ synced: true, entry: saved.SaveMediaListEntry });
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
      { error: "Could not sync progress with AniList" },
      { status: 502 },
    );
  }
}
