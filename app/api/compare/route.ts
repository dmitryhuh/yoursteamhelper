import { NextRequest, NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { UpstreamError } from "@/lib/errors";
import { REGIONS } from "@/lib/regions";
import { fetchPrices } from "@/lib/steam-store";
import type { CompareRow } from "@/lib/types";

export async function GET(request: NextRequest) {
  const appId = Number(request.nextUrl.searchParams.get("appid"));
  if (!Number.isInteger(appId) || appId <= 0) {
    return NextResponse.json({ error: "bad_appid" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const rows = await cached<CompareRow[]>(`compare:${appId}`, 15 * 60_000, async () => {
      const results = await Promise.allSettled(
        REGIONS.map(async (region): Promise<CompareRow | null> => {
          const info = (await fetchPrices([appId], region.cc)).get(appId);
          if (!info) return null;
          return {
            cc: region.cc,
            currency: info.currency,
            price: info.price,
            oldPrice: info.oldPrice,
            discount: info.discount,
          };
        })
      );
      if (results.every((result) => result.status === "rejected")) {
        throw new UpstreamError("compare_unavailable");
      }
      return results.flatMap((result) =>
        result.status === "fulfilled" && result.value ? [result.value] : []
      );
    });

    return NextResponse.json(
      { appId, rows },
      { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=900" } }
    );
  } catch {
    return NextResponse.json(
      { error: "compare_unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
