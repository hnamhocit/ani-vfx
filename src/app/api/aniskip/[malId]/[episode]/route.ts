import { type NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ malId: string; episode: string }> },
) {
  const { malId: rawMalId, episode: rawEpisode } = await context.params;
  const malId = Number(rawMalId);
  const episode = Number(rawEpisode);
  if (
    !Number.isSafeInteger(malId) ||
    malId <= 0 ||
    !Number.isSafeInteger(episode) ||
    episode <= 0
  ) {
    return NextResponse.json(
      { error: "Invalid anime or episode" },
      { status: 400 },
    );
  }

  const rawDuration = Number(request.nextUrl.searchParams.get("duration"));
  const episodeLength =
    Number.isFinite(rawDuration) && rawDuration > 0 && rawDuration <= 36_000
      ? String(Math.round(rawDuration))
      : "0";

  const url = new URL(
    `https://api.aniskip.com/v2/skip-times/${malId}/${episode}`,
  );
  for (const skipType of ["op", "ed", "mixed-op", "mixed-ed", "recap"]) {
    url.searchParams.append("types", skipType);
  }
  url.searchParams.set("episodeLength", episodeLength);

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return NextResponse.json({ found: false, results: [] });
    return NextResponse.json(await response.json(), {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return NextResponse.json({ found: false, results: [] });
  }
}
