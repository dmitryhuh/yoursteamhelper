import { connection, NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { UpstreamError } from "@/lib/errors";
import { CURRENCIES } from "@/lib/regions";
import type { RatesResponse } from "@/lib/types";

// Бесплатный источник без ключа. Требует указать ссылку на ExchangeRate-API (есть в футере).
const RATES_URL = "https://open.er-api.com/v6/latest/USD";

export async function GET() {
  await connection();

  try {
    const data = await cached<RatesResponse>("rates:usd", 60 * 60_000, async () => {
      const response = await fetch(RATES_URL, {
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new UpstreamError("rates_http_error");

      const body = (await response.json()) as { result?: string; rates?: Record<string, number> };
      if (body.result !== "success" || !body.rates) throw new UpstreamError("rates_bad_payload");

      const rates: Record<string, number> = { USD: 1 };
      for (const code of CURRENCIES) {
        const value = body.rates[code];
        if (typeof value === "number" && value > 0) rates[code] = value;
      }
      return { base: "USD", rates, updatedAt: Date.now() };
    });

    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" },
    });
  } catch {
    return NextResponse.json(
      { error: "rates_unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
