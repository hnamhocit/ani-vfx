import "server-only";

export const ANILIST_TOKEN_COOKIE = "ani-vfx-anilist-token";
export const ANILIST_STATE_COOKIE = "ani-vfx-anilist-oauth-state";
export const ANILIST_GRAPHQL_URL = "https://graphql.anilist.co";

export class AniListUnauthorizedError extends Error {
  constructor() {
    super("AniList token is unauthorized");
    this.name = "AniListUnauthorizedError";
  }
}

export function getAniListRedirectUri(origin: string) {
  return new URL("/api/auth/anilist/callback", origin).toString();
}

export async function queryAniListAsUser<T>(
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
) {
  const response = await fetch(ANILIST_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (response.status === 401) throw new AniListUnauthorizedError();
  if (!response.ok) throw new Error("AniList request failed");
  const payload = (await response.json()) as {
    data?: T | null;
    errors?: unknown[];
  };
  if (payload.errors?.length) {
    const details = JSON.stringify(payload.errors);
    if (/unauthori[sz]ed|invalid token|not authenticated/i.test(details)) {
      throw new AniListUnauthorizedError();
    }
    throw new Error("AniList GraphQL request failed");
  }
  if (!payload.data) {
    throw new Error("AniList GraphQL request failed");
  }
  return payload.data;
}
