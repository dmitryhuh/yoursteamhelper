import { createHmac, timingSafeEqual } from "node:crypto";

export const STEAM_SESSION_COOKIE = "ysh_steam_session";
export const STEAM_STATE_COOKIE = "ysh_steam_oauth_state";

const STEAM_OPENID_ENDPOINT = "https://steamcommunity.com/openid/login";

export function getAppUrl(): string {
  const configured = process.env.APP_URL?.trim() || "http://localhost:3000";
  const url = new URL(configured);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("APP_URL must use http or https.");
  }
  return url.origin;
}

export function getSteamApiKey(): string {
  const key = process.env.STEAM_API_KEY?.trim();
  if (!key) throw new Error("STEAM_API_KEY is missing from .env.local.");
  return key;
}

function getSessionSecret(): Buffer {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters.");
  }
  return Buffer.from(value, "utf8");
}

export function createSteamSessionToken(steamId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({ steamId, iat: now, exp: now + 60 * 60 * 24 * 30 }),
    "utf8"
  ).toString("base64url");
  const signature = createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function readSteamSessionToken(token?: string): { steamId: string } | null {
  if (!token) return null;

  let secret: Buffer;
  try {
    secret = getSessionSecret();
  } catch (error) {
    // Раньше это молча превращалось в «гость». Теперь причина видна в консоли сервера.
    console.error("[steam-session]", error instanceof Error ? error.message : error);
    return null;
  }

  try {
    const [payload, signature, extra] = token.split(".");
    if (!payload || !signature || extra) return null;

    const expected = createHmac("sha256", secret).update(payload).digest();
    const received = Buffer.from(signature, "base64url");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      steamId?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.steamId !== "string" || !/^\d{17}$/.test(parsed.steamId)) return null;
    if (typeof parsed.exp !== "number" || parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return { steamId: parsed.steamId };
  } catch {
    return null;
  }
}

export function steamOpenIdEndpoint(): string {
  return STEAM_OPENID_ENDPOINT;
}

export function isSecureUrl(appUrl: string): boolean {
  return appUrl.startsWith("https://");
}
