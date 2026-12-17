import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_CC, isValidCc } from "@/lib/regions";
import { fetchDeals } from "@/lib/steam-store";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("cc");
  const cc = isValidCc(raw) ? raw : DEFAULT_CC;

  try {
    const result = await fetchDeals(cc);
    return NextResponse.json(
      { cc, ...result },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
    );
  } catch {
    return NextResponse.json(
      { error: "deals_unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
