import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { AUTH_COOKIE_NAME } from "@/lib/auth";
import { fetchCurrentUser } from "@/lib/auth-server";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const result = await fetchCurrentUser(token);
  if ("error" in result) {
    const response = NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
    if (result.status === 401) {
      response.cookies.delete(AUTH_COOKIE_NAME);
    }
    return response;
  }

  return NextResponse.json({ user: result.user });
}
