import { NextRequest, NextResponse } from "next/server";

import { BACKEND_URL } from "@/lib/auth";
import { jsonAuthenticatedProxy } from "@/lib/api-server";

export async function GET() {
  return jsonAuthenticatedProxy("/watchlist");
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  return jsonAuthenticatedProxy("/watchlist", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
