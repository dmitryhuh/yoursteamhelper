import type { Deal } from "./types";

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", trade: "™", reg: "®", copy: "©",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** "$59.99" → 5999, "999₴" → 99900, "1 499₴" → 149900, "59,99€" → 5999 */
export function parsePriceMinor(text: string): number | null {
  const digits = text.replace(/\D/g, "");
  if (!digits) return null;
  const value = Number(digits);
  return /[.,]\d{2}(?!\d)/.test(text) ? value : value * 100;
}

/** Разбирает results_html из store.steampowered.com/search/results (infinite=1). */
export function parseSearchHtml(html: string, currency: string): Deal[] {
  const deals: Deal[] = [];
  const seen = new Set<number>();

  for (const chunk of html.split("<a ").slice(1)) {
    if (!chunk.includes("search_result_row")) continue;

    const idMatch = chunk.match(/data-ds-appid="(\d+)"/); // у бандлов тут список или нет вовсе
    if (!idMatch) continue;
    const id = Number(idMatch[1]);
    if (seen.has(id)) continue;

    const rawTitle = chunk.match(/<span class="title">([\s\S]*?)<\/span>/)?.[1];
    const discount = Number(chunk.match(/data-discount="(\d+)"/)?.[1] ?? 0);
    const price = Number(chunk.match(/data-price-final="(\d+)"/)?.[1] ?? 0);
    if (!rawTitle || discount <= 0 || price <= 0) continue;

    const originalText = chunk.match(/class="discount_original_price"[^>]*>([^<]*)</)?.[1];
    let oldPrice = originalText ? parsePriceMinor(decodeEntities(originalText)) : null;
    if (!oldPrice || oldPrice <= price) {
      oldPrice = Math.round((price * 100) / (100 - Math.min(discount, 99)));
    }

    const srcset2x = chunk.match(/srcset="[^"]*?(\S+)\s+2x/)?.[1];
    const src = chunk.match(/<img[^>]*?\ssrc="([^"]+)"/)?.[1];
    const image = srcset2x || src;

    const windows = /platform_img\s+win/.test(chunk);
    const mac = /platform_img\s+mac/.test(chunk);
    const linux = /platform_img\s+linux/.test(chunk);
    const hasPlatforms = windows || mac || linux;

    seen.add(id);
    deals.push({
      id,
      title: decodeEntities(rawTitle).trim(),
      discount,
      price,
      oldPrice,
      currency,
      windows: hasPlatforms ? windows : undefined,
      mac: hasPlatforms ? mac : undefined,
      linux: hasPlatforms ? linux : undefined,
      image: image ? decodeEntities(image) : undefined,
    });
  }
  return deals;
}