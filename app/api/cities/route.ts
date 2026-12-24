import type { NextRequest } from "next/server";
import { searchCities } from "@/lib/cities";

/** Longer than any place name with its state. */
const MAX_QUERY_LENGTH = 64;

export function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") ?? "";
  return Response.json(searchCities(query.slice(0, MAX_QUERY_LENGTH)));
}
