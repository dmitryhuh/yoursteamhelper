import { REGIONS } from "./regions";

export type Rates = Record<string, number>; // сколько единиц валюты в 1 USD

const LOCALE_BY_CURRENCY = new Map(REGIONS.map((region) => [region.currency, region.locale]));

/** Steam отдаёт цены в минорных единицах (копейки/центы). */
export function formatMoney(minor: number, currency: string): string {
  const value = minor / 100;
  const locale = LOCALE_BY_CURRENCY.get(currency) ?? "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

/** Конвертация в минорных единицах. null — если курса нет. */
export function convertMinor(minor: number, from: string, to: string, rates?: Rates): number | null {
  if (from === to) return minor;
  const fromRate = rates?.[from];
  const toRate = rates?.[to];
  if (!fromRate || !toRate) return null;
  return Math.round((minor / fromRate) * toRate);
}
