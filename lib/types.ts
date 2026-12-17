// Все цены — в минорных единицах валюты (копейки/центы), как отдаёт Steam.

export type Deal = {
  id: number;
  title: string;
  discount: number;
  price: number;
  oldPrice: number;
  currency: string;
  windows?: boolean;
  mac?: boolean;
  linux?: boolean;
  image?: string;
  rank?: number; // реальный адрес обложки из ленты Steam (у новых игр путь с хешем)
};

export type DealsResponse = {
  cc: string;
  currency: string;
  deals: Deal[];
  source: "live" | "curated";
  updatedAt: number;
  counts?: { featured: number; search: number; curated: number };
};

export type PriceInfo = {
  id: number;
  currency: string;
  price: number;
  oldPrice: number;
  discount: number;
};

export type CompareRow = {
  cc: string;
  currency: string;
  price: number;
  oldPrice: number;
  discount: number;
};

export type RatesResponse = {
  base: "USD";
  rates: Record<string, number>;
  updatedAt: number;
};

export type SavedGame = { id: number; title: string; image?: string };

export type SteamProfile = {
  steamId: string;
  personaName: string;
  avatar: string;
  profileUrl: string;
  personaState?: number;
  visibilityState?: number;
};

export type SteamGame = {
  appId: number;
  name: string;
  playtimeForever: number;
  playtimeTwoWeeks: number;
  icon: string;
};

/** Серверный резолвер обложки: сам находит рабочий адрес и делает редирект. */
export const coverApiUrl = (appId: number) => `/api/cover?appid=${appId}`;
