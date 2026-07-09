import { NextResponse } from "next/server";

import { AUTH_COOKIE_NAME, BACKEND_URL } from "@/lib/auth";

type BackendError = {
  detail?: string | { msg: string }[];
};

function getErrorMessage(data: BackendError, status: number): string {
  if (typeof data.detail === "string") {
    return data.detail;
  }
  if (Array.isArray(data.detail) && data.detail[0]?.msg) {
    return data.detail[0].msg;
  }
  return `Backend error (${status})`;
}

export async function getAuthToken(): Promise<string | null> {
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();
  return cookieStore.get(AUTH_COOKIE_NAME)?.value ?? null;
}

export async function proxyAuthenticatedRequest(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = await getAuthToken();
  if (!token) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(`${BACKEND_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
}

export async function proxyOptionalAuthRequest(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = await getAuthToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(`${BACKEND_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
}

export async function jsonOptionalAuthProxy(
  path: string,
  init: RequestInit = {},
): Promise<NextResponse> {
  const response = await proxyOptionalAuthRequest(path, init);
  const data = await response.json();

  if (!response.ok) {
    return NextResponse.json(
      { error: getErrorMessage(data as BackendError, response.status) },
      { status: response.status },
    );
  }

  return NextResponse.json(data);
}

export async function jsonAuthenticatedProxy(
  path: string,
  init: RequestInit = {},
): Promise<NextResponse> {
  const response = await proxyAuthenticatedRequest(path, init);
  const data = await response.json();

  if (!response.ok) {
    return NextResponse.json(
      { error: getErrorMessage(data as BackendError, response.status) },
      { status: response.status },
    );
  }

  return NextResponse.json(data);
}
