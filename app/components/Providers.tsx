"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DEFAULT_CC, isValidCc, CURRENCIES } from "@/lib/regions";
import { SEED_GAMES } from "@/lib/seed-games";
import { convertMinor, formatMoney, type Rates } from "@/lib/money";
import { isAbort } from "@/lib/utils";
import type { RatesResponse, SavedGame, SteamGame, SteamProfile } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Аккаунт: профиль и библиотека грузятся один раз для всего сайта     */
/* ------------------------------------------------------------------ */

export type Library = { visible: boolean; gameCount: number; games: SteamGame[] };

type AccountValue = {
  status: "loading" | "guest" | "signed-in";
  profile: SteamProfile | null;
  library: Library | null;
  libraryError: string;
  ownedIds: Set<number>;
};

const AccountContext = createContext<AccountValue | null>(null);

export function useAccount(): AccountValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount must be used inside <Providers>.");
  return value;
}

type MeResponse = { authenticated?: boolean; profile?: SteamProfile; error?: string; steamId?: string };
type GamesResponse = Partial<Library> & { error?: string };

function AccountProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AccountValue["status"]>("loading");
  const [profile, setProfile] = useState<SteamProfile | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [libraryError, setLibraryError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const options = { cache: "no-store" as const, signal: controller.signal };

    async function load() {
      try {
        const [meResponse, gamesResponse] = await Promise.all([
          fetch("/api/me", options),
          fetch("/api/me/games", options).catch((cause) => {
            if (isAbort(cause)) throw cause;
            return null;
          }),
        ]);

        if (meResponse.status === 401) {
          setStatus("guest");
          return;
        }

        const me = (await meResponse.json().catch(() => ({}))) as MeResponse;
        if (me.profile) {
          setProfile(me.profile);
        } else if (me.authenticated && me.steamId) {
          // Steam API временно недоступен, но сессия валидна — не выкидываем в «гости».
          setProfile({
            steamId: me.steamId,
            personaName: "Steam user",
            avatar: "",
            profileUrl: `https://steamcommunity.com/profiles/${me.steamId}/`,
          });
        } else {
          setStatus("guest");
          return;
        }
        setStatus("signed-in");

        if (gamesResponse && gamesResponse.ok) {
          const data = (await gamesResponse.json().catch(() => ({}))) as GamesResponse;
          setLibrary({
            visible: Boolean(data.visible),
            gameCount: typeof data.gameCount === "number" ? data.gameCount : 0,
            games: Array.isArray(data.games) ? data.games : [],
          });
        } else {
          const data = gamesResponse
            ? ((await gamesResponse.json().catch(() => ({}))) as GamesResponse)
            : {};
          setLibraryError(data.error || "steam_library_request_failed");
        }
      } catch (cause) {
        if (isAbort(cause)) return;
        setStatus("guest");
      }
    }

    void load();
    return () => controller.abort();
  }, []);

  const ownedIds = useMemo(
    () => new Set((library?.visible ? library.games : []).map((game) => game.appId)),
    [library]
  );

  const value = useMemo(
    () => ({ status, profile, library, libraryError, ownedIds }),
    [status, profile, library, libraryError, ownedIds]
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

/* ------------------------------------------------------------------ */
/* Настройки: регион, валюта показа, «скрыть мои игры», сохранённые     */
/* ------------------------------------------------------------------ */

const PREFS_KEY = "ysh-prefs-v2";
const SAVED_KEY = "ysh-saved-v2";
const LEGACY_SAVED_KEY = "ysh-saved-games";

type PrefsValue = {
  ready: boolean;
  cc: string;
  setCc: (cc: string) => void;
  display: string; // "same" или код валюты
  setDisplay: (currency: string) => void;
  hideOwned: boolean;
  setHideOwned: (value: boolean) => void;
  saved: SavedGame[];
  isSaved: (id: number) => boolean;
  toggleSaved: (game: SavedGame) => void;
};

const PrefsContext = createContext<PrefsValue | null>(null);

export function usePrefs(): PrefsValue {
  const value = useContext(PrefsContext);
  if (!value) throw new Error("usePrefs must be used inside <Providers>.");
  return value;
}

function parseSaved(raw: string | null): SavedGame[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const result: SavedGame[] = [];
    for (const item of parsed) {
      if (typeof item === "number" && Number.isInteger(item)) {
        // Старый формат: только id. Название берём из подборки, иначе заглушка.
        const seed = SEED_GAMES.find((game) => game.id === item);
        result.push({ id: item, title: seed?.title ?? `App ${item}` });
      } else if (
        item &&
        typeof item === "object" &&
        typeof (item as SavedGame).id === "number" &&
        typeof (item as SavedGame).title === "string"
      ) {
        const image = (item as SavedGame).image;
        result.push({
          id: (item as SavedGame).id,
          title: (item as SavedGame).title,
          ...(typeof image === "string" && image ? { image } : {}),
        });
      }
    }
    return result;
  } catch {
    return null;
  }
}

function PrefsProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [cc, setCc] = useState(DEFAULT_CC);
  const [display, setDisplay] = useState("same");
  const [hideOwned, setHideOwned] = useState(false);
  const [saved, setSaved] = useState<SavedGame[]>([]);

  // Читаем localStorage один раз после монтирования (SSR-безопасно).
  useEffect(() => {
    try {
      const rawPrefs = window.localStorage.getItem(PREFS_KEY);
      if (rawPrefs) {
        const prefs = JSON.parse(rawPrefs) as { cc?: unknown; display?: unknown; hideOwned?: unknown };
        if (isValidCc(typeof prefs.cc === "string" ? prefs.cc : null)) setCc(prefs.cc as string);
        if (typeof prefs.display === "string" && (prefs.display === "same" || CURRENCIES.includes(prefs.display))) {
          setDisplay(prefs.display);
        }
        if (typeof prefs.hideOwned === "boolean") setHideOwned(prefs.hideOwned);
      }
    } catch {
      // повреждённые данные — остаёмся на значениях по умолчанию
    }
    try {
      const next =
        parseSaved(window.localStorage.getItem(SAVED_KEY)) ??
        parseSaved(window.localStorage.getItem(LEGACY_SAVED_KEY));
      if (next) setSaved(next);
    } catch {
      // localStorage недоступен
    }
    setReady(true);
  }, []);

  // Пишем только после чтения — иначе можно затереть сохранённое пустым значением.
  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify({ cc, display, hideOwned }));
    } catch {
      // ignore
    }
  }, [cc, display, hideOwned, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
    } catch {
      // ignore
    }
  }, [saved, ready]);

  // Синхронизация между вкладками.
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === SAVED_KEY) {
        const next = parseSaved(event.newValue);
        if (next) setSaved(next);
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const isSaved = useCallback((id: number) => saved.some((game) => game.id === id), [saved]);

  const toggleSaved = useCallback((game: SavedGame) => {
    setSaved((current) =>
      current.some((item) => item.id === game.id)
        ? current.filter((item) => item.id !== game.id)
        : [...current, { id: game.id, title: game.title, image: game.image }]
    );
  }, []);

  const value = useMemo(
    () => ({ ready, cc, setCc, display, setDisplay, hideOwned, setHideOwned, saved, isSaved, toggleSaved }),
    [ready, cc, display, hideOwned, saved, isSaved, toggleSaved]
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

/* ------------------------------------------------------------------ */
/* Курсы валют                                                          */
/* ------------------------------------------------------------------ */

type RatesValue = { rates?: Rates; updatedAt?: number };
const RatesContext = createContext<RatesValue>({});

export function useRates(): RatesValue {
  return useContext(RatesContext);
}

function RatesProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<RatesValue>({});

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/rates", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as RatesResponse;
        if (data?.rates) setValue({ rates: data.rates, updatedAt: data.updatedAt });
      })
      .catch(() => {
        // без курсов сайт работает, просто без «≈» конвертации
      });
    return () => controller.abort();
  }, []);

  return <RatesContext.Provider value={value}>{children}</RatesContext.Provider>;
}

/** Возвращает функцию: цена → строка вида "≈ $12.30" либо null, если конвертация не нужна/невозможна. */
export function useApprox() {
  const { display } = usePrefs();
  const { rates } = useRates();
  return useCallback(
    (minor: number, currency: string): string | null => {
      if (display === "same" || display === currency) return null;
      const converted = convertMinor(minor, currency, display, rates);
      return converted === null ? null : `≈ ${formatMoney(converted, display)}`;
    },
    [display, rates]
  );
}

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <AccountProvider>
      <PrefsProvider>
        <RatesProvider>{children}</RatesProvider>
      </PrefsProvider>
    </AccountProvider>
  );
}
