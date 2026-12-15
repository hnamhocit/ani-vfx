import { type NextRequest, NextResponse } from "next/server";
import {
  ANILIST_STATE_COOKIE,
  getAniListRedirectUri,
  getRequestOrigin,
  isSecureRequest,
} from "@/services/anilist-oauth";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const clientId = process.env.ANILIST_CLIENT_ID;
  if (!clientId) {
    return NextResponse.redirect(
      new URL("/library?anilist=not-configured", origin),
    );
  }

  const state = crypto.randomUUID();
  const authorizeUrl = new URL("https://anilist.co/api/v2/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("redirect_uri", getAniListRedirectUri(origin));
  authorizeUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(ANILIST_STATE_COOKIE, state, {
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 5 * 60,
  });
  return response;
}
