import { NextRequest } from "next/server";

import { proxyAuthRequest } from "@/lib/auth-server";

export async function POST(request: NextRequest) {
  const body = await request.json();
  return proxyAuthRequest("register", body);
}
