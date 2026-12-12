import { NextResponse, type NextRequest } from "next/server";
import {
  ANILIST_STATE_COOKIE,
  getAniListRedirectUri,
} from "@/services/anilist-oauth";

export async function GET(request: NextRequest) {
  const clientId = process.env.ANILIST_CLIENT_ID;
  if (!clientId) {
    return NextResponse.redirect(
      new URL("/library?anilist=not-configured", request.url),
    );
  }

  const state = crypto.randomUUID();
  const authorizeUrl = new URL("https://anilist.co/api/v2/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set(
    "redirect_uri",
    getAniListRedirectUri(request.nextUrl.origin),
  );
  authorizeUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(ANILIST_STATE_COOKIE, state, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: 5 * 60,
  });
  return response;
}
