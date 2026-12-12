import { NextResponse } from "next/server";
import type { AniListStaffProfile } from "@/types/anilist";
import { queryAniList } from "./graphql";

const STAFF_QUERY = `
  query ($id: Int) {
    Staff(id: $id) {
      id
      name { full native }
      image { large }
      description(asHtml: false)
      languageV2
      primaryOccupations
      yearsActive
      siteUrl
      staffMedia(page: 1, perPage: 8, sort: POPULARITY_DESC, type: ANIME) {
        edges {
          staffRole
          node {
            id
            title { romaji english }
            format
            seasonYear
            coverImage { large }
          }
        }
      }
    }
  }
`;

export async function getStaff(id: number) {
  const result = await queryAniList<{ Staff: AniListStaffProfile | null }>(
    STAFF_QUERY,
    { id },
  );
  if (!result) {
    return NextResponse.json(
      { error: "Could not load AniList staff profile" },
      { status: 502 },
    );
  }
  if (!result.Staff) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ data: result.Staff });
}
