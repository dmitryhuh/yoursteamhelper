"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import CompareModal from "../components/CompareModal";
import GameRow from "../components/GameRow";
import Icon from "../components/Icon";
import PageShell from "../components/PageShell";
import RegionBar from "../components/RegionBar";
import { useAccount, usePrefs } from "../components/Providers";
import { isAbort } from "@/lib/utils";
import type { PriceInfo } from "@/lib/types";

export default function SavedPage() {
  const { saved, ready, cc } = usePrefs();
  const { ownedIds } = useAccount();

  const [priceState, setPriceState] = useState<{ cc: string; byId: Record<number, PriceInfo> }>({
    cc: "",
    byId: {},
  });
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [compareGame, setCompareGame] = useState<{ id: number; title: string } | null>(null);

  const idsKey = useMemo(
    () => saved.map((game) => game.id).sort((a, b) => a - b).join(","),
    [saved]
  );

  useEffect(() => {
    if (!ready || !idsKey) return;
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);

    fetch(`/api/prices?cc=${cc}&ids=${idsKey}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("prices_failed");
        const json = (await response.json()) as { prices?: PriceInfo[] };
        const byId: Record<number, PriceInfo> = {};
        for (const price of json.prices ?? []) byId[price.id] = price;
        setPriceState({ cc, byId });
      })
      .catch((cause) => {
        if (!isAbort(cause)) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [ready, idsKey, cc, reloadKey]);

  const prices = priceState.cc === cc ? priceState.byId : {};

  const rows = useMemo(() => {
    return saved
      .map((game) => ({ game, price: prices[game.id] }))
      .sort((a, b) => {
        const discountDiff = (b.price?.discount ?? 0) - (a.price?.discount ?? 0);
        return discountDiff !== 0 ? discountDiff : a.game.title.localeCompare(b.game.title);
      });
  }, [saved, prices]);

  const onSaleCount = rows.filter((row) => (row.price?.discount ?? 0) > 0).length;

  return (
    <PageShell>
      <section className="page-heading">
        <h1>Saved Games</h1>
      </section>

      <RegionBar />

      {!ready ? null : saved.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Icon name="bookmark" size={22} />
          </div>
          <strong>No saved games yet</strong>
          <Link className="empty-link" href="/">
            Browse deals
          </Link>
        </div>
      ) : (
        <section className="results" aria-label="Saved games">
          <div className="results-caption">
            <span>
              <strong>{saved.length}</strong> {saved.length === 1 ? "game" : "games"}
              {Object.keys(prices).length > 0 && (
                <>
                  {" "}· <strong>{onSaleCount}</strong> on sale now
                </>
              )}
            </span>
            <span className="currency-note">{loading ? "Updating prices…" : "Current prices"}</span>
          </div>

          {failed && (
            <p className="source-note">
              Could not load current prices.{" "}
              <button type="button" className="inline-link" onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </button>
            </p>
          )}

          <div className="game-list">
            {rows.map(({ game, price }, index) => (
              <GameRow
                key={game.id}
                id={game.id}
                title={game.title}
                price={price ? price.price : null}
                oldPrice={price?.oldPrice}
                discount={price?.discount}
                currency={price?.currency}
                owned={ownedIds.has(game.id)}
                image={game.image}
                index={index}
                onCompare={setCompareGame}
              />
            ))}
          </div>
        </section>
      )}

      {compareGame && <CompareModal game={compareGame} onClose={() => setCompareGame(null)} />}
    </PageShell>
  );
}
