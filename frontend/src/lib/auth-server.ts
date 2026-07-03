import { NextResponse } from "next/server";

import {
  AUTH_COOKIE_MAX_AGE,
  AUTH_COOKIE_NAME,
  BACKEND_URL,
  type AuthResponse,
  type User,
} from "@/lib/auth";

type BackendAuthResponse = {
  access_token: string;
  token_type: string;
  user: User;
};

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

export async function proxyAuthRequest(
  path: "register" | "login",
  body: unknown,
): Promise<NextResponse<AuthResponse | { error: string }>> {
  const response = await fetch(`${BACKEND_URL}/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await response.json()) as BackendAuthResponse | BackendError;

  if (!response.ok) {
    return NextResponse.json(
      { error: getErrorMessage(data as BackendError, response.status) },
      { status: response.status },
    );
  }

  const authData = data as BackendAuthResponse;
  const nextResponse = NextResponse.json<AuthResponse>({ user: authData.user });
  nextResponse.cookies.set(AUTH_COOKIE_NAME, authData.access_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_COOKIE_MAX_AGE,
  });
  return nextResponse;
}

export async function fetchCurrentUser(
  token: string,
): Promise<{ user: User } | { error: string; status: number }> {
  const response = await fetch(`${BACKEND_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  const data = (await response.json()) as User | BackendError;

  if (!response.ok) {
    return {
      error: getErrorMessage(data as BackendError, response.status),
      status: response.status,
    };
  }

  return { user: data as User };
}
