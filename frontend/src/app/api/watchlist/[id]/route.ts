import { NextRequest, NextResponse } from "next/server";

import { proxyAuthenticatedRequest } from "@/lib/api-server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const body = await request.json();
  const response = await proxyAuthenticatedRequest(`/watchlist/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();

  if (!response.ok) {
    return NextResponse.json(
      { error: typeof data.detail === "string" ? data.detail : "Request failed" },
      { status: response.status },
    );
  }

  return NextResponse.json(data);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const response = await proxyAuthenticatedRequest(`/watchlist/${id}`, {
    method: "DELETE",
  });

  if (response.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  const data = await response.json();
  return NextResponse.json(
    { error: typeof data.detail === "string" ? data.detail : "Request failed" },
    { status: response.status },
  );
}
