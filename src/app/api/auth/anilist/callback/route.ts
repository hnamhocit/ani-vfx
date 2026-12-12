import { NextResponse, type NextRequest } from "next/server";
import {
  ANILIST_STATE_COOKIE,
  ANILIST_TOKEN_COOKIE,
  getAniListRedirectUri,
} from "@/services/anilist-oauth";

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  token_type?: string;
}

function redirectToLibrary(request: NextRequest, status: string) {
  return NextResponse.redirect(
    new URL(`/library?anilist=${status}`, request.url),
  );
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const expectedState = request.cookies.get(ANILIST_STATE_COOKIE)?.value;
  const clientId = process.env.ANILIST_CLIENT_ID;
  const clientSecret = process.env.ANILIST_CLIENT_SECRET;

  if (
    url.searchParams.has("error") ||
    !code ||
    !returnedState ||
    !expectedState ||
    returnedState !== expectedState ||
    !clientId ||
    !clientSecret
  ) {
    const response = redirectToLibrary(
      request,
      !clientId || !clientSecret ? "not-configured" : "error",
    );
    response.cookies.delete(ANILIST_STATE_COOKIE);
    return response;
  }

  try {
    const tokenResponse = await fetch("https://anilist.co/api/v2/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "authorization_code",
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: getAniListRedirectUri(url.origin),
        code,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenResponse.ok) throw new Error("AniList token exchange failed");

    const token = (await tokenResponse.json()) as TokenResponse;
    if (!token.access_token) throw new Error("AniList returned no access token");

    const response = redirectToLibrary(request, "connected");
    response.cookies.delete(ANILIST_STATE_COOKIE);
    response.cookies.set(ANILIST_TOKEN_COOKIE, token.access_token, {
      httpOnly: true,
      secure: url.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: Math.max(60, Math.min(token.expires_in ?? 31_536_000, 31_536_000)),
    });
    return response;
  } catch {
    const response = redirectToLibrary(request, "error");
    response.cookies.delete(ANILIST_STATE_COOKIE);
    return response;
  }
}
