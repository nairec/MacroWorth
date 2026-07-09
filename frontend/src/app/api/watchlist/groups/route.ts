import { NextRequest, NextResponse } from "next/server";

import { jsonAuthenticatedProxy } from "@/lib/api-server";

export async function GET() {
  return jsonAuthenticatedProxy("/watchlist/groups");
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  return jsonAuthenticatedProxy("/watchlist/groups", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
