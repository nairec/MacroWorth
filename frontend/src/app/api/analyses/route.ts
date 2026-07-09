import { NextRequest } from "next/server";

import { jsonAuthenticatedProxy } from "@/lib/api-server";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = new URLSearchParams();

  const analysisType = params.get("analysis_type");
  const limit = params.get("limit");
  const offset = params.get("offset");

  if (analysisType) query.set("analysis_type", analysisType);
  if (limit) query.set("limit", limit);
  if (offset) query.set("offset", offset);

  const suffix = query.toString() ? `?${query.toString()}` : "";
  return jsonAuthenticatedProxy(`/analyses${suffix}`);
}
