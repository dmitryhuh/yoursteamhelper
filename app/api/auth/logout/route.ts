import { NextResponse } from "next/server";
import { getAppUrl, isSecureUrl, STEAM_SESSION_COOKIE } from "@/lib/steam-session";

export async function POST() {
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  let secure = false;
  try {
    secure = isSecureUrl(getAppUrl());
  } catch {
    // неверный APP_URL не должен мешать выйти
  }
  response.cookies.set(STEAM_SESSION_COOKIE, "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
