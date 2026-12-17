import { NextRequest, NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { UpstreamError } from "@/lib/errors";
import { getSteamApiKey, readSteamSessionToken, STEAM_SESSION_COOKIE } from "@/lib/steam-session";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const session = readSteamSessionToken(request.cookies.get(STEAM_SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401, headers: NO_STORE });
  }

  try {
    const player = await cached(`profile:${session.steamId}`, 60_000, async () => {
      const apiUrl = new URL("https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/");
      apiUrl.searchParams.set("key", getSteamApiKey());
      apiUrl.searchParams.set("steamids", session.steamId);

      const upstream = await fetch(apiUrl, { cache: "no-store", signal: AbortSignal.timeout(12_000) });
      if (!upstream.ok) throw new UpstreamError("steam_profile_unavailable");

      const data = (await upstream.json()) as {
        response?: { players?: Array<Record<string, unknown>> };
      };
      const first = data.response?.players?.[0];
      if (!first) throw new UpstreamError("steam_profile_not_found");
      return first;
    });

    return NextResponse.json(
      {
        authenticated: true,
        profile: {
          steamId: session.steamId,
          personaName: typeof player.personaname === "string" ? player.personaname : "Steam user",
          avatar: typeof player.avatarfull === "string" ? player.avatarfull : "",
          profileUrl:
            typeof player.profileurl === "string"
              ? player.profileurl
              : `https://steamcommunity.com/profiles/${session.steamId}/`,
          personaState: typeof player.personastate === "number" ? player.personastate : 0,
          visibilityState:
            typeof player.communityvisibilitystate === "number" ? player.communityvisibilitystate : 0,
        },
      },
      { headers: NO_STORE }
    );
  } catch (error) {
    let code = "steam_profile_request_failed";
    let status = 503;
    if (error instanceof UpstreamError) {
      code = error.code;
      status = 502;
    } else if (error instanceof Error && error.message.includes("STEAM_API_KEY")) {
      code = "steam_api_key_missing";
    }
    return NextResponse.json(
      { authenticated: true, error: code, steamId: session.steamId },
      { status, headers: NO_STORE }
    );
  }
}
