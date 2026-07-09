import { NextRequest, NextResponse } from "next/server";

import { proxyOptionalAuthRequest } from "@/lib/api-server";
import { normalizeCompareResponse } from "@/lib/comparison";

const TIMEOUT_MS = 300_000;

export async function GET(request: NextRequest) {
  const inputA = request.nextUrl.searchParams.get("input_a");
  const inputB = request.nextUrl.searchParams.get("input_b");

  if (!inputA || !inputB) {
    return NextResponse.json(
      { error: "Missing input_a or input_b parameter" },
      { status: 400 },
    );
  }

  const params = new URLSearchParams({
    input_a: inputA,
    input_b: inputB,
  });

  const url = `/compare?${params.toString()}`;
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

    return NextResponse.json(normalizeCompareResponse(raw));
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
