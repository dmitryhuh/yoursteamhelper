export type Region = {
  cc: string; // код страны для Steam Store API
  name: string;
  currency: string; // ожидаемая валюта (для подписей; форматирование берёт валюту из ответа Steam)
  flag: string;
  locale: string;
};

export const REGIONS: Region[] = [
  { cc: "ua", name: "Ukraine", currency: "UAH", flag: "🇺🇦", locale: "uk-UA" },
  { cc: "us", name: "United States", currency: "USD", flag: "🇺🇸", locale: "en-US" },
  { cc: "de", name: "Europe", currency: "EUR", flag: "🇪🇺", locale: "de-DE" },
  { cc: "pl", name: "Poland", currency: "PLN", flag: "🇵🇱", locale: "pl-PL" },
  { cc: "gb", name: "United Kingdom", currency: "GBP", flag: "🇬🇧", locale: "en-GB" },
  { cc: "kz", name: "Kazakhstan", currency: "KZT", flag: "🇰🇿", locale: "ru-KZ" },
  { cc: "br", name: "Brazil", currency: "BRL", flag: "🇧🇷", locale: "pt-BR" },
  { cc: "ca", name: "Canada", currency: "CAD", flag: "🇨🇦", locale: "en-CA" },
  { cc: "au", name: "Australia", currency: "AUD", flag: "🇦🇺", locale: "en-AU" },
];

export const DEFAULT_CC = "ua";

export const CURRENCIES: string[] = [...new Set(REGIONS.map((region) => region.currency))];

export function getRegion(cc: string): Region {
  return REGIONS.find((region) => region.cc === cc) ?? REGIONS[0];
}

export function isValidCc(cc: string | null | undefined): cc is string {
  return !!cc && REGIONS.some((region) => region.cc === cc);
}
