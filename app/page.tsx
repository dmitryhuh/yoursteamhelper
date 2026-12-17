"use client";

import { useEffect, useMemo, useState } from "react";
import CompareModal from "./components/CompareModal";
import GameRow from "./components/GameRow";
import Icon from "./components/Icon";
import PageShell from "./components/PageShell";
import RegionBar from "./components/RegionBar";
import { useAccount, usePrefs } from "./components/Providers";
import { getRegion } from "@/lib/regions";
import { isAbort, timeAgo } from "@/lib/utils";
import type { DealsResponse } from "@/lib/types";

const PAGE_SIZE = 40;
const DISCOUNT_STEPS = [0, 25, 50, 75];
const PLATFORMS = [
  { value: "all", label: "Any platform" },
  { value: "windows", label: "Windows" },
  { value: "mac", label: "macOS" },
  { value: "linux", label: "Linux" },
] as const;
type Platform = (typeof PLATFORMS)[number]["value"];

const SORTS = [
  { value: "discount", label: "Highest discount" },
  { value: "savings", label: "Biggest savings" },
  { value: "price-low", label: "Price: low to high" },
  { value: "price-high", label: "Price: high to low" },
  { value: "discount-low", label: "Lowest discount" },
  { value: "title", label: "Name: A–Z" },
  { value: "relevance", label: "Most popular" },
  
] as const;
type SortKey = (typeof SORTS)[number]["value"];

const AUTH_ERRORS: Record<string, string> = {
  cancelled: "Sign-in was cancelled.",
  invalid_state: "The sign-in session expired or the site address does not match APP_URL. Please try again.",
  invalid_return_url: "The site address does not match APP_URL. Open the site via the exact APP_URL.",
  steam_unreachable: "Steam could not be reached. Please try again in a moment.",
  steam_verification_failed: "Steam could not verify the sign-in. Please try again.",
  assertion_rejected: "Steam rejected the sign-in. Please try again.",
  server_configuration: "The server is not configured for sign-in (check SESSION_SECRET).",
};

export default function DealsPage() {
  const { cc, ready, hideOwned, setHideOwned } = usePrefs();
  const { status, library, ownedIds } = useAccount();

  const [data, setData] = useState<DealsResponse | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  const [query, setQuery] = useState("");
  const [minDiscount, setMinDiscount] = useState(0);
  const [platform, setPlatform] = useState<Platform>("all");
  const [sort, setSort] = useState<SortKey>("relevance");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [compareGame, setCompareGame] = useState<{ id: number; title: string } | null>(null);
  const [authError, setAuthError] = useState("");

  // Ошибка входа приходит в ?steam_error=...; показываем и очищаем адрес.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("steam_error");
    if (!code) return;
    setAuthError(AUTH_ERRORS[code] ?? `Steam sign-in failed (${code}). Please try again.`);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    setLoadState("loading");
    setData(null);

    fetch(`/api/deals?cc=${cc}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("deals_failed");
        return (await response.json()) as DealsResponse;
      })
      .then((json) => {
        setData(json);
        setLoadState("ready");
      })
      .catch((cause) => {
        if (!isAbort(cause)) setLoadState("error");
      });

    return () => controller.abort();
  }, [cc, ready, reloadKey]);

  const canHideOwned = status === "signed-in" && Boolean(library?.visible);
  const hideOwnedActive = hideOwned && canHideOwned;
  const deals = useMemo(() => data?.deals ?? [], [data]);

  const visible = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const result = deals.filter((deal) => {
      if (deal.discount < minDiscount) return false;
      // Для игр без данных о платформах (подборка) фильтр не скрывает.
      if (platform !== "all" && deal[platform] === false) return false;
      if (hideOwnedActive && ownedIds.has(deal.id)) return false;
      if (normalizedQuery && !deal.title.toLowerCase().includes(normalizedQuery) && !String(deal.id).includes(normalizedQuery)) {
        return false;
      }
      return true;
    });

    const sorted = [...result];
    switch (sort) {
      case "savings":
        return sorted.sort((a, b) => b.oldPrice - b.price - (a.oldPrice - a.price));
      case "price-low":
        return sorted.sort((a, b) => a.price - b.price);
      case "price-high":
        return sorted.sort((a, b) => b.price - a.price);
      case "discount-low":
        return sorted.sort((a, b) => a.discount - b.discount);
      case "title":
        return sorted.sort((a, b) => a.title.localeCompare(b.title));
      default:
        return sorted.sort((a, b) => b.discount - a.discount);
    }
  }, [deals, hideOwnedActive, minDiscount, ownedIds, platform, query, sort]);

  const shown = visible.slice(0, limit);
  const hasActiveFilters =
    query.trim() !== "" || minDiscount > 0 || platform !== "all" || hideOwnedActive || sort !== "discount";

  function resetFilters() {
    setQuery("");
    setMinDiscount(0);
    setPlatform("all");
    setHideOwned(false);
    setSort("discount");
    setLimit(PAGE_SIZE);
  }

  const region = getRegion(cc);
  const currency = data?.currency || region.currency;

  return (
    <PageShell>
      <section className="page-heading">
        <h1>Steam Deals</h1>
        <div className="region-badge" aria-label={`Store region: ${region.name}, ${currency}`}>
          <span>{region.flag}</span>
          <span>{region.cc.toUpperCase()}</span>
          <span className="region-dot">·</span>
          <code>{currency}</code>
        </div>
      </section>

      {authError && (
        <div className="auth-banner" role="alert">
          <span>{authError}</span>
          <button type="button" onClick={() => setAuthError("")} aria-label="Dismiss">
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

      <RegionBar />

      <div className="catalog-layout">
        <aside className="filters" aria-label="Catalog filters">
          <div className="filter-group">
            <div className="filter-title">Minimum discount</div>
            <div className="genre-list">
              {DISCOUNT_STEPS.map((step) => (
                <button
                  key={step}
                  type="button"
                  className={`genre-option ${minDiscount === step ? "selected" : ""}`}
                  onClick={() => {
                    setMinDiscount(step);
                    setLimit(PAGE_SIZE);
                  }}
                >
                  <span>{step === 0 ? "Any" : `${step}% or more`}</span>
                  <span className="genre-count">{deals.filter((deal) => deal.discount >= step).length}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-title">Platform</div>
            <div className="genre-list">
              {PLATFORMS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`genre-option ${platform === item.value ? "selected" : ""}`}
                  onClick={() => {
                    setPlatform(item.value);
                    setLimit(PAGE_SIZE);
                  }}
                >
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {canHideOwned && (
            <>
              <div className="filter-rule" />
              <button
                type="button"
                className={`saved-filter ${hideOwned ? "selected" : ""}`}
                onClick={() => setHideOwned(!hideOwned)}
                aria-pressed={hideOwned}
              >
                <Icon name="check" size={15} />
                <span>Hide games I own</span>
                <span className="saved-number">{deals.filter((deal) => ownedIds.has(deal.id)).length}</span>
              </button>
            </>
          )}

          {hasActiveFilters && (
            <button type="button" className="reset-filters" onClick={resetFilters}>
              <Icon name="refresh" size={14} />
              <span>Reset</span>
            </button>
          )}
        </aside>

        <section className="results" aria-label="Discounted games">
          <div className="results-toolbar">
            <label className="search-box">
              <Icon name="search" size={16} />
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setLimit(PAGE_SIZE);
                }}
                placeholder="Search title or App ID..."
                aria-label="Search games"
              />
              {query && (
                <button type="button" className="clear-search" onClick={() => setQuery("")} aria-label="Clear search">
                  <Icon name="close" size={14} />
                </button>
              )}
            </label>

            <label className="sort-control">
              <Icon name="sort" size={15} />
              <span className="select-wrap">
                <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)} aria-label="Sort games">
                  {SORTS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <Icon name="chevron" size={15} />
              </span>
            </label>
          </div>

          <div className="results-caption">
            <span>
              <strong>{visible.length}</strong> {visible.length === 1 ? "game" : "games"}
            </span>
            <span className="currency-note">
              {data
                ? `${data.source === "live" ? "Live from Steam" : "Curated list"} · updated ${timeAgo(data.updatedAt)}`
                : currency}
            </span>
          </div>

          {data?.counts && data.source === "live" && data.counts.search === 0 && (
            <p className="source-note">
              The full discount catalog is unavailable right now, so only Steam’s highlighted deals are shown.
            </p>
          )}

          {data?.source === "curated" && (
            <p className="source-note">Steam’s live discount feed is unavailable right now, so a curated list of popular games is shown.</p>
          )}

          {loadState === "loading" ? (
            <div className="game-list" aria-busy="true" aria-label="Loading deals">
              {Array.from({ length: 6 }, (_, index) => (
                <div className="skeleton-row" key={index} />
              ))}
            </div>
          ) : loadState === "error" ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Icon name="refresh" size={22} />
              </div>
              <strong>Could not load deals from Steam</strong>
              <button type="button" onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </button>
            </div>
          ) : visible.length > 0 ? (
            <>
              <div className="game-list">
                {shown.map((deal, index) => (
                  <GameRow
                    key={deal.id}
                    id={deal.id}
                    title={deal.title}
                    price={deal.price}
                    oldPrice={deal.oldPrice}
                    discount={deal.discount}
                    currency={deal.currency}
                    owned={ownedIds.has(deal.id)}
                    windows={deal.windows}
                    mac={deal.mac}
                    linux={deal.linux}
                    image={deal.image}
                    index={index % PAGE_SIZE}
                    onCompare={setCompareGame}
                  />
                ))}
              </div>
              {visible.length > shown.length && (
                <div className="load-more">
                  <button type="button" onClick={() => setLimit((value) => value + PAGE_SIZE)}>
                    Show {Math.min(PAGE_SIZE, visible.length - shown.length)} more ({visible.length - shown.length} left)
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">
                <Icon name="search" size={22} />
              </div>
              <strong>No matches</strong>
              {hasActiveFilters && (
                <button type="button" onClick={resetFilters}>
                  Reset filters
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {compareGame && <CompareModal game={compareGame} onClose={() => setCompareGame(null)} />}
    </PageShell>
  );
}
