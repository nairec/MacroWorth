import { NextRequest, NextResponse } from "next/server";

import { BACKEND_URL } from "@/lib/auth";

type BackendError = {
  detail?: string;
};

export async function GET(request: NextRequest) {
  const symbols = request.nextUrl.searchParams.get("symbols");
  if (!symbols) {
    return NextResponse.json(
      { error: "Missing symbols parameter" },
      { status: 400 },
    );
  }

  const params = new URLSearchParams({ symbols });
  const response = await fetch(`${BACKEND_URL}/market/quotes?${params.toString()}`, {
    cache: "no-store",
  });
  const data = await response.json();

  if (!response.ok) {
    const message =
      typeof (data as BackendError)?.detail === "string"
        ? (data as BackendError).detail
        : `Backend error (${response.status})`;
    return NextResponse.json({ error: message }, { status: response.status });
  }

  return NextResponse.json(data);
}
