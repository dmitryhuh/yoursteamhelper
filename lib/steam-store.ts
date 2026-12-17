import { cached } from "./cache";
import { UpstreamError } from "./errors";
import { SEED_GAMES } from "./seed-games";
import type { Deal, PriceInfo } from "./types";
import { getRegion } from "./regions";
import { parseSearchHtml } from "./steam-search";

const STORE = "https://store.steampowered.com";
const DEALS_TTL = 10 * 60_000;

async function getJson<T>(url: string, timeoutMs = 12_000): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new UpstreamError(`steam_http_${response.status}`);
  return (await response.json()) as T;
}

type AppDetailsEntry = { success?: boolean; data?: unknown };

function readOverview(id: number, entry: AppDetailsEntry | undefined): PriceInfo | null {
  const data = entry?.data;
  // Для бесплатных игр Steam отдаёт data: [] — цены нет.
  if (!entry?.success || !data || typeof data !== "object" || Array.isArray(data)) return null;
  const overview = (data as {
    price_overview?: { currency?: string; initial?: number; final?: number; discount_percent?: number };
  }).price_overview;
  if (!overview || typeof overview.final !== "number" || typeof overview.currency !== "string") return null;
  return {
    id,
    currency: overview.currency,
    price: overview.final,
    oldPrice: typeof overview.initial === "number" ? overview.initial : overview.final,
    discount: typeof overview.discount_percent === "number" ? overview.discount_percent : 0,
  };
}

/** Цены нескольких игр в одном регионе (appdetails + filters=price_overview). */
export async function fetchPrices(ids: number[], cc: string): Promise<Map<number, PriceInfo>> {
  const unique = [...new Set(ids)];
  const chunks: number[][] = [];
  for (let i = 0; i < unique.length; i += 25) chunks.push(unique.slice(i, i + 25));

  const result = new Map<number, PriceInfo>();
  await Promise.all(
    chunks.map(async (chunk) => {
      const data = await getJson<Record<string, AppDetailsEntry>>(
        `${STORE}/api/appdetails?appids=${chunk.join(",")}&cc=${cc}&filters=price_overview`
      );
      for (const id of chunk) {
        const info = readOverview(id, data?.[String(id)]);
        if (info) result.set(id, info);
      }
    })
  );
  return result;
}

type FeaturedItem = {
  id?: number;
  type?: number;
  name?: string;
  discounted?: boolean;
  discount_percent?: number;
  original_price?: number | null;
  final_price?: number;
  currency?: string;
  windows_available?: boolean;
  mac_available?: boolean;
  linux_available?: boolean;
  header_image?: string;
  large_capsule_image?: string;
};
type FeaturedGroup = { items?: FeaturedItem[] };
type FeaturedResponse = {
  specials?: FeaturedGroup;
  top_sellers?: FeaturedGroup;
  new_releases?: FeaturedGroup;
};

async function fetchFeaturedDeals(cc: string): Promise<Deal[]> {
  const data = await getJson<FeaturedResponse>(`${STORE}/api/featuredcategories?cc=${cc}&l=english`);
  const seen = new Set<number>();
  const deals: Deal[] = [];

  for (const group of [data.specials, data.top_sellers, data.new_releases]) {
    for (const item of group?.items ?? []) {
      if (typeof item.id !== "number" || seen.has(item.id)) continue;
      if ((item.type ?? 0) !== 0) continue; // только игры, без бандлов
      if (!item.discounted || !item.discount_percent) continue;
      if (
        typeof item.final_price !== "number" ||
        typeof item.original_price !== "number" ||
        typeof item.currency !== "string" ||
        !item.name
      ) {
        continue;
      }
      seen.add(item.id);
      deals.push({
        id: item.id,
        title: item.name,
        discount: item.discount_percent,
        price: item.final_price,
        oldPrice: item.original_price,
        currency: item.currency,
        windows: item.windows_available,
        mac: item.mac_available,
        linux: item.linux_available,
        image: item.header_image || item.large_capsule_image || undefined,
      });
    }
  }
  return deals;
}

const SEARCH_PAGE_SIZE = 100;
const SEARCH_PAGES = 6; // до 600 игр со скидкой; поменяй число, чтобы получить больше/меньше

/** Полный каталог скидок: поиск Steam (specials=1), только игры (category1=998), по рейтингу отзывов. */
async function fetchSearchDeals(cc: string): Promise<Deal[]> {
  const currency = getRegion(cc).currency;
  const pages = await Promise.allSettled(
    Array.from({ length: SEARCH_PAGES }, (_, index) =>
      getJson<{ results_html?: string }>(
        `${STORE}/search/results/?query=&start=${index * SEARCH_PAGE_SIZE}&count=${SEARCH_PAGE_SIZE}` +
          `&specials=1&category1=998&sort_by=Reviews_DESC&cc=${cc}&l=english&infinite=1`,
        15_000
      )
    )
  );

  if (pages.every((page) => page.status === "rejected")) throw new UpstreamError("search_unavailable");

  const deals: Deal[] = [];
  for (const page of pages) {
    if (page.status === "fulfilled" && typeof page.value.results_html === "string") {
      deals.push(...parseSearchHtml(page.value.results_html, currency));
    }
  }
  return deals;
}

export type DealsResult = {
  deals: Deal[];
  source: "live" | "curated";
  currency: string;
  updatedAt: number;
  counts: { featured: number; search: number; curated: number };
};

export function fetchDeals(cc: string): Promise<DealsResult> {
  return cached(`deals:${cc}`, DEALS_TTL, async () => {
    const [featuredResult, searchResult] = await Promise.allSettled([
      fetchFeaturedDeals(cc),
      fetchSearchDeals(cc),
    ]);
    const featured = featuredResult.status === "fulfilled" ? featuredResult.value : [];
    const search = searchResult.status === "fulfilled" ? searchResult.value : [];

    // Валюту берём из ответа Steam, а не из нашего конфига.
    const realCurrency = featured[0]?.currency;
    if (realCurrency) for (const deal of search) deal.currency = realCurrency;

    // Лента (featured) приоритетнее: у неё качественные обложки и флаги платформ.
    const byId = new Map<number, Deal>();
    for (const deal of [...featured, ...search]) {
      if (!byId.has(deal.id)) byId.set(deal.id, deal);
    }
    const liveCount = byId.size;

    // Подборка популярных игр — только если живых данных почти нет.
    let curatedCount = 0;
    let curatedFailed = false;
    if (liveCount < 20) {
      try {
        const missing = SEED_GAMES.filter((game) => !byId.has(game.id));
        const prices = await fetchPrices(missing.map((game) => game.id), cc);
        for (const game of missing) {
          const info = prices.get(game.id);
          if (!info || info.discount <= 0) continue;
          byId.set(game.id, {
            id: game.id,
            title: game.title,
            discount: info.discount,
            price: info.price,
            oldPrice: info.oldPrice,
            currency: info.currency,
          });
          curatedCount += 1;
        }
      } catch {
        curatedFailed = true;
      }
    }

    if (
      featuredResult.status === "rejected" &&
      searchResult.status === "rejected" &&
      curatedFailed
    ) {
      throw new UpstreamError("deals_unavailable");
    }

    const deals = [...byId.values()];
    return {
      deals,
      source: liveCount > 0 ? "live" : "curated",
      currency: deals[0]?.currency ?? "",
      updatedAt: Date.now(),
      counts: { featured: featured.length, search: search.length, curated: curatedCount },
    } satisfies DealsResult;
  });
}