import { randomBytes } from "node:crypto";
import { connection, NextResponse } from "next/server";
import {
  getAppUrl,
  isSecureUrl,
  steamOpenIdEndpoint,
  STEAM_STATE_COOKIE,
} from "@/lib/steam-session";

export async function GET() {
  // Явно динамический роут: state должен быть уникальным на каждый вход
  // и никогда не попадать в статический пререндер.
  await connection();

  const appUrl = getAppUrl();
  const state = randomBytes(32).toString("hex");

  const returnTo = new URL("/api/auth/steam/callback", appUrl);
  returnTo.searchParams.set("state", state);

  const loginUrl = new URL(steamOpenIdEndpoint());
  loginUrl.searchParams.set("openid.ns", "http://specs.openid.net/auth/2.0");
  loginUrl.searchParams.set("openid.mode", "checkid_setup");
  loginUrl.searchParams.set("openid.return_to", returnTo.toString());
  loginUrl.searchParams.set("openid.realm", `${appUrl}/`);
  loginUrl.searchParams.set("openid.identity", "http://specs.openid.net/auth/2.0/identifier_select");
  loginUrl.searchParams.set("openid.claimed_id", "http://specs.openid.net/auth/2.0/identifier_select");

  const response = NextResponse.redirect(loginUrl);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(STEAM_STATE_COOKIE, state, {
    httpOnly: true,
    secure: isSecureUrl(appUrl),
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60,
  });
  return response;
}
