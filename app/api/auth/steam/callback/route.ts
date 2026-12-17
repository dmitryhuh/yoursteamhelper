import { NextRequest, NextResponse } from "next/server";
import {
  createSteamSessionToken,
  getAppUrl,
  isSecureUrl,
  steamOpenIdEndpoint,
  STEAM_SESSION_COOKIE,
  STEAM_STATE_COOKIE,
} from "@/lib/steam-session";

const OPENID_NS = "http://specs.openid.net/auth/2.0";
const STEAM_ID_PATTERN = /^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/;
const REQUIRED_SIGNED_FIELDS = [
  "op_endpoint",
  "claimed_id",
  "identity",
  "return_to",
  "response_nonce",
  "assoc_handle",
];

function clearStateCookie(response: NextResponse, secure: boolean) {
  response.cookies.set(STEAM_STATE_COOKIE, "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

function redirectWithError(appUrl: string, code: string) {
  const response = NextResponse.redirect(new URL(`/?steam_error=${encodeURIComponent(code)}`, appUrl));
  response.headers.set("Cache-Control", "no-store");
  clearStateCookie(response, isSecureUrl(appUrl));
  return response;
}

export async function GET(request: NextRequest) {
  const appUrl = getAppUrl();
  const params = request.nextUrl.searchParams;

  const returnedState = params.get("state");
  const savedState = request.cookies.get(STEAM_STATE_COOKIE)?.value;
  if (!returnedState || !savedState || returnedState !== savedState) {
    return redirectWithError(appUrl, "invalid_state");
  }

  if (params.get("openid.mode") === "cancel") {
    return redirectWithError(appUrl, "cancelled");
  }

  if (
    params.get("openid.ns") !== OPENID_NS ||
    params.get("openid.mode") !== "id_res" ||
    params.get("openid.op_endpoint") !== steamOpenIdEndpoint()
  ) {
    return redirectWithError(appUrl, "invalid_response");
  }

  const expectedReturnTo = new URL("/api/auth/steam/callback", appUrl);
  expectedReturnTo.searchParams.set("state", savedState);
  if (params.get("openid.return_to") !== expectedReturnTo.toString()) {
    return redirectWithError(appUrl, "invalid_return_url");
  }

  const claimedId = params.get("openid.claimed_id") || "";
  const identity = params.get("openid.identity") || "";
  const claimedMatch = claimedId.match(STEAM_ID_PATTERN);
  const signedFields = (params.get("openid.signed") || "").split(",");

  if (
    !claimedMatch ||
    claimedId !== identity ||
    !params.get("openid.sig") ||
    REQUIRED_SIGNED_FIELDS.some((field) => !signedFields.includes(field))
  ) {
    return redirectWithError(appUrl, "invalid_identity");
  }

  const verificationBody = new URLSearchParams();
  for (const [key, value] of params.entries()) {
    if (key.startsWith("openid.")) verificationBody.append(key, value);
  }
  verificationBody.set("openid.mode", "check_authentication");

  let verificationText = "";
  try {
    const verification = await fetch(steamOpenIdEndpoint(), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "text/plain" },
      body: verificationBody,
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!verification.ok) return redirectWithError(appUrl, "steam_verification_failed");
    verificationText = await verification.text();
  } catch {
    return redirectWithError(appUrl, "steam_unreachable");
  }

  if (!verificationText.includes("is_valid:true")) {
    return redirectWithError(appUrl, "assertion_rejected");
  }

  const steamId = claimedMatch[1];
  let sessionToken: string;
  try {
    sessionToken = createSteamSessionToken(steamId);
  } catch (error) {
    console.error("[steam-auth]", error instanceof Error ? error.message : error);
    return redirectWithError(appUrl, "server_configuration");
  }

  const secure = isSecureUrl(appUrl);
  const response = NextResponse.redirect(new URL("/profile", appUrl));
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(STEAM_SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  clearStateCookie(response, secure);
  return response;
}
