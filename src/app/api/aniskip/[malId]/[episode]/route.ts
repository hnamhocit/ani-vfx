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

  const url = new URL(
    `https://api.aniskip.com/v2/skip-times/${malId}/${episode}`,
  );
  url.searchParams.append("types", "op");
  url.searchParams.append("types", "ed");
  url.searchParams.set(
    "episodeLength",
    request.nextUrl.searchParams.get("duration") ?? "0",
  );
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
