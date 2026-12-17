import { NextRequest, NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { DEFAULT_CC, isValidCc } from "@/lib/regions";
import { fetchPrices } from "@/lib/steam-store";
import type { PriceInfo } from "@/lib/types";

const MAX_IDS = 100;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawCc = params.get("cc");
  const cc = isValidCc(rawCc) ? rawCc : DEFAULT_CC;

  const ids = [
    ...new Set(
      (params.get("ids") || "")
        .split(",")
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value > 0)
    ),
  ]
    .sort((a, b) => a - b)
    .slice(0, MAX_IDS);

  if (ids.length === 0) {
    return NextResponse.json({ cc, prices: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  try {
    const prices = await cached<PriceInfo[]>(`prices:${cc}:${ids.join(",")}`, 5 * 60_000, async () => {
      const map = await fetchPrices(ids, cc);
      return [...map.values()];
    });
    return NextResponse.json(
      { cc, prices },
      { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" } }
    );
  } catch {
    return NextResponse.json(
      { error: "prices_unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
