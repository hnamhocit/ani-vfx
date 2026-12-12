import { type NextRequest, NextResponse } from "next/server";
import {
  ANILIST_TOKEN_COOKIE,
  queryAniListAsUser,
} from "@/services/anilist-oauth";

interface CurrentEntry {
  Viewer: { id: number } | null;
}

interface CurrentMediaEntry {
  MediaList: { progress: number; status: string } | null;
}

interface SavedEntry {
  SaveMediaListEntry: { id: number; progress: number; status: string } | null;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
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
    totalEpisodes?: unknown;
  } | null;
  const mediaId = Number(body?.mediaId);
  const progress = Number(body?.progress);
  const totalEpisodes = Number(body?.totalEpisodes);
  if (
    !Number.isSafeInteger(mediaId) ||
    mediaId <= 0 ||
    !Number.isSafeInteger(progress) ||
    progress <= 0 ||
    progress > 500 ||
    (body?.totalEpisodes != null &&
      (!Number.isSafeInteger(totalEpisodes) || totalEpisodes <= 0))
  ) {
    return NextResponse.json(
      { error: "Invalid progress data" },
      { status: 400 },
    );
  }

  try {
    const viewer = await queryAniListAsUser<CurrentEntry>(
      token,
      `query { Viewer { id } }`,
    );
    if (!viewer.Viewer) throw new Error("AniList viewer unavailable");
    const current = await queryAniListAsUser<CurrentMediaEntry>(
      token,
      `query ($mediaId: Int, $userId: Int) {
        MediaList(mediaId: $mediaId, userId: $userId, type: ANIME) { progress status }
      }`,
      { mediaId, userId: viewer.Viewer.id },
    );

    const oldEntry = current.MediaList;
    const nextProgress = Math.max(oldEntry?.progress ?? 0, progress);
    const isComplete =
      oldEntry?.status === "COMPLETED" ||
      (totalEpisodes > 0 && nextProgress >= totalEpisodes);
    if (
      oldEntry &&
      oldEntry.progress >= nextProgress &&
      oldEntry.status === (isComplete ? "COMPLETED" : "CURRENT")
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
        status: isComplete ? "COMPLETED" : "CURRENT",
      },
    );
    if (!saved.SaveMediaListEntry)
      throw new Error("AniList did not save progress");
    return NextResponse.json({ synced: true, entry: saved.SaveMediaListEntry });
  } catch {
    return NextResponse.json(
      { error: "Could not sync progress with AniList" },
      { status: 502 },
    );
  }
}
