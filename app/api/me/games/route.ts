import { NextRequest, NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { UpstreamError } from "@/lib/errors";
import { getSteamApiKey, readSteamSessionToken, STEAM_SESSION_COOKIE } from "@/lib/steam-session";
import type { SteamGame } from "@/lib/types";

const NO_STORE = { "Cache-Control": "no-store" };

type OwnedGamesResponse = {
  response?: {
    game_count?: number;
    games?: Array<{
      appid?: number;
      name?: string;
      playtime_forever?: number;
      playtime_2weeks?: number;
      img_icon_url?: string;
    }>;
  };
};

export async function GET(request: NextRequest) {
  const session = readSteamSessionToken(request.cookies.get(STEAM_SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401, headers: NO_STORE });
  }

  try {
    const library = await cached(`library:${session.steamId}`, 2 * 60_000, async () => {
      const apiUrl = new URL("https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/");
      apiUrl.searchParams.set("key", getSteamApiKey());
      apiUrl.searchParams.set("steamid", session.steamId);
      apiUrl.searchParams.set("include_appinfo", "true");
      apiUrl.searchParams.set("include_played_free_games", "true");

      const upstream = await fetch(apiUrl, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
      if (!upstream.ok) throw new UpstreamError("steam_library_unavailable");

      const data = (await upstream.json()) as OwnedGamesResponse;
      const body = data.response;

      // Приватная библиотека: Steam возвращает пустой response.
      // Публичная, но пустая: game_count = 0 — это НЕ приватность.
      const visible = typeof body?.game_count === "number" || Array.isArray(body?.games);

      const games: SteamGame[] = (body?.games || [])
        .filter((game) => typeof game.appid === "number")
        .map((game) => ({
          appId: game.appid as number,
          name: typeof game.name === "string" ? game.name : `App ${game.appid}`,
          playtimeForever: typeof game.playtime_forever === "number" ? game.playtime_forever : 0,
          playtimeTwoWeeks: typeof game.playtime_2weeks === "number" ? game.playtime_2weeks : 0,
          icon:
            typeof game.img_icon_url === "string" && game.img_icon_url
              ? `https://media.steampowered.com/steamcommunity/public/images/apps/${game.appid}/${game.img_icon_url}.jpg`
              : "",
        }))
        .sort((a, b) => b.playtimeForever - a.playtimeForever);

      return {
        visible,
        gameCount: typeof body?.game_count === "number" ? body.game_count : games.length,
        games,
      };
    });

    return NextResponse.json(library, { headers: NO_STORE });
  } catch (error) {
    let code = "steam_library_request_failed";
    let status = 503;
    if (error instanceof UpstreamError) {
      code = error.code;
      status = 502;
    } else if (error instanceof Error && error.message.includes("STEAM_API_KEY")) {
      code = "steam_api_key_missing";
    }
    return NextResponse.json({ error: code }, { status, headers: NO_STORE });
  }
}
