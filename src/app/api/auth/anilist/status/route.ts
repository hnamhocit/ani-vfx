import { type NextRequest, NextResponse } from "next/server";
import {
  ANILIST_TOKEN_COOKIE,
  AniListUnauthorizedError,
  queryAniListAsUser,
} from "@/services/anilist-oauth";

interface AniListViewer {
  Viewer: {
    id: number;
    name: string;
    avatar?: { medium?: string | null } | null;
  } | null;
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ANILIST_TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({
      connected: false,
      configured: Boolean(
        process.env.ANILIST_CLIENT_ID && process.env.ANILIST_CLIENT_SECRET,
      ),
    });
  }

  try {
    const result = await queryAniListAsUser<AniListViewer>(
      token,
      `query { Viewer { id name avatar { medium } } }`,
    );
    if (!result.Viewer) throw new Error("AniList viewer unavailable");
    return NextResponse.json({
      connected: true,
      configured: true,
      user: result.Viewer,
    });
  } catch (error) {
    if (!(error instanceof AniListUnauthorizedError)) {
      return NextResponse.json(
        { connected: false, configured: true, unavailable: true },
        { status: 502 },
      );
    }
    const response = NextResponse.json(
      { connected: false, configured: true, expired: true },
      { status: 200 },
    );
    response.cookies.delete(ANILIST_TOKEN_COOKIE);
    return response;
  }
}

export async function DELETE(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 },
    );
  }
  const response = NextResponse.json({ connected: false });
  response.cookies.delete(ANILIST_TOKEN_COOKIE);
  return response;
}
