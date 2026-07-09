import { NextRequest, NextResponse } from "next/server";

import { proxyOptionalAuthRequest } from "@/lib/api-server";
import { normalizeAnalyzeFundResponse } from "@/lib/fund-analysis";

const TIMEOUT_MS = 300_000;

export async function GET(request: NextRequest) {
  const isinOrName = request.nextUrl.searchParams.get("isin_or_name");

  if (!isinOrName) {
    return NextResponse.json(
      { error: "Missing isin_or_name parameter" },
      { status: 400 },
    );
  }

  const url = `/analyze_fund?isin_or_name=${encodeURIComponent(isinOrName)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await proxyOptionalAuthRequest(url, {
      signal: controller.signal,
    });
    const raw = await response.json();

    if (!response.ok) {
      const message =
        typeof raw?.detail === "string"
          ? raw.detail
          : `Backend error (${response.status})`;
      return NextResponse.json({ error: message }, { status: response.status });
    }

    return NextResponse.json(normalizeAnalyzeFundResponse(raw));
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        { error: "Backend request timed out" },
        { status: 504 },
      );
    }
    return NextResponse.json(
      { error: "Failed to connect to backend" },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
}
