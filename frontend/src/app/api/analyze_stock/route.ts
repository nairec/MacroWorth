import { NextRequest, NextResponse } from "next/server";

import { normalizeAnalyzeStockResponse } from "@/lib/stock-analysis";

const BACKEND_URL = "http://127.0.0.1:8000";
const TIMEOUT_MS = 300_000;

export async function GET(request: NextRequest) {
  const ticker = request.nextUrl.searchParams.get("ticker");

  if (!ticker) {
    return NextResponse.json(
      { error: "Missing ticker parameter" },
      { status: 400 },
    );
  }

  const url = `${BACKEND_URL}/analyze_stock?ticker=${encodeURIComponent(ticker)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    const raw = await response.json();

    if (!response.ok) {
      const message =
        typeof raw?.detail === "string"
          ? raw.detail
          : `Backend error (${response.status})`;
      return NextResponse.json({ error: message }, { status: response.status });
    }

    return NextResponse.json(normalizeAnalyzeStockResponse(raw));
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
