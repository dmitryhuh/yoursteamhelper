import { NextRequest, NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { UpstreamError } from "@/lib/errors";

// У новых игр Steam хранит обложку по адресу с хешем, и «угадать» его по App ID нельзя.
// Этот роут находит рабочий адрес и перенаправляет на него. Результат кэшируется на сутки.

async function isImage(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function resolveCover(appId: number): Promise<string> {
  // 1) Классические пути (работают для большинства старых игр).
  const candidates = [
    `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`,
    `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/header.jpg`,
    `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`,
  ];
  for (const url of candidates) {
    if (await isImage(url)) return url;
  }

  // 2) Официальный ответ магазина: там всегда актуальный адрес (в т.ч. с хешем).
  try {
    const response = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&filters=basic`,
      { cache: "no-store", signal: AbortSignal.timeout(8_000) }
    );
    if (response.ok) {
      const data = (await response.json()) as Record<string, { success?: boolean; data?: unknown }>;
      const entry = data?.[String(appId)];
      const details = entry?.data;
      if (entry?.success && details && typeof details === "object" && !Array.isArray(details)) {
        const header = (details as { header_image?: unknown }).header_image;
        if (typeof header === "string" && header.startsWith("https://")) return header;
      }
    }
  } catch {
    // переходим к ошибке ниже
  }

  throw new UpstreamError("cover_not_found");
}

export async function GET(request: NextRequest) {
  const appId = Number(request.nextUrl.searchParams.get("appid"));
  if (!Number.isInteger(appId) || appId <= 0) {
    return new NextResponse(null, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const url = await cached(`cover:${appId}`, 24 * 60 * 60_000, () => resolveCover(appId));
    return NextResponse.redirect(url, {
      status: 302,
      headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
    });
  } catch {
    // Ошибки не кэшируются на сервере; браузеру разрешаем короткий кэш, чтобы не долбить Steam.
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "public, max-age=600" } });
  }
}
