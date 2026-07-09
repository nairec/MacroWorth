import { NextResponse } from "next/server";

import { jsonAuthenticatedProxy } from "@/lib/api-server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  return jsonAuthenticatedProxy(`/analyses/${id}`);
}
