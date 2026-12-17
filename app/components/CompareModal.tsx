"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import { usePrefs, useRates } from "./Providers";
import { convertMinor, formatMoney } from "@/lib/money";
import { getRegion, REGIONS } from "@/lib/regions";
import { isAbort } from "@/lib/utils";
import type { CompareRow } from "@/lib/types";

export default function CompareModal({
  game,
  onClose,
}: {
  game: { id: number; title: string };
  onClose: () => void;
}) {
  const { cc, display } = usePrefs();
  const { rates } = useRates();
  const [rows, setRows] = useState<CompareRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/compare?appid=${game.id}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("compare_failed");
        const data = (await response.json()) as { rows?: CompareRow[] };
        setRows(Array.isArray(data.rows) ? data.rows : []);
      })
      .catch((cause) => {
        if (!isAbort(cause)) setFailed(true);
      });
    return () => controller.abort();
  }, [game.id]);

  useEffect(() => {
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const target = display === "same" ? "USD" : display;

  const view = useMemo(() => {
    if (!rows) return null;
    const enriched = rows.map((row) => ({
      ...row,
      region: getRegion(row.cc),
      converted: convertMinor(row.price, row.currency, target, rates),
    }));
    const canCompare = enriched.length > 0 && enriched.every((row) => row.converted !== null);
    const sorted = canCompare
      ? [...enriched].sort((a, b) => (a.converted as number) - (b.converted as number))
      : enriched;
    const max = canCompare ? Math.max(...sorted.map((row) => row.converted as number)) : 0;
    const current = sorted.find((row) => row.cc === cc);
    const missing = REGIONS.filter((region) => !rows.some((row) => row.cc === region.cc));
    return { sorted, canCompare, max, current, missing };
  }, [rows, rates, target, cc]);

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="compare-title">
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">PRICE BY REGION</span>
            <h2 id="compare-title">{game.title}</h2>
          </div>
          <button ref={closeRef} type="button" className="clear-search" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </div>

        {failed ? (
          <p className="modal-state">Could not load regional prices. Please try again later.</p>
        ) : !view ? (
          <p className="modal-state">Loading prices from {REGIONS.length} regions…</p>
        ) : view.sorted.length === 0 ? (
          <p className="modal-state">Steam has no price for this game (it may be free or unavailable).</p>
        ) : (
          <>
            <ul className="compare-list">
              {view.sorted.map((row, index) => {
                const isCurrent = row.cc === cc;
                const delta =
                  view.canCompare && view.current && !isCurrent
                    ? Math.round(
                        (((row.converted as number) - (view.current.converted as number)) /
                          (view.current.converted as number)) *
                          100
                      )
                    : null;
                return (
                  <li key={row.cc} className={`compare-row ${isCurrent ? "is-current" : ""}`}>
                    <div className="compare-top">
                      <span className="compare-region">
                        {row.region.flag} {row.region.name}
                        {view.canCompare && index === 0 && <em className="tag-cheapest">Cheapest</em>}
                        {isCurrent && <em className="tag-current">Your region</em>}
                      </span>
                      <span className="compare-price">
                        <strong>{formatMoney(row.price, row.currency)}</strong>
                        {row.discount > 0 && <small>−{row.discount}%</small>}
                      </span>
                    </div>
                    {view.canCompare && (
                      <div className="compare-bottom">
                        <div className="compare-bar" aria-hidden="true">
                          <span style={{ width: `${((row.converted as number) / view.max) * 100}%` }} />
                        </div>
                        <span className="compare-approx">
                          ≈ {formatMoney(row.converted as number, target)}
                          {delta !== null && (
                            <i className={delta < 0 ? "is-cheaper" : delta > 0 ? "is-pricier" : ""}>
                              {delta > 0 ? `+${delta}%` : `${delta}%`}
                            </i>
                          )}
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {view.missing.length > 0 && (
              <p className="modal-note">
                No price in: {view.missing.map((region) => region.name).join(", ")}.
              </p>
            )}
            <p className="modal-note">
              {view.canCompare
                ? `Converted to ${target} at market rates — approximate. `
                : "Exchange rates are unavailable, so only local prices are shown. "}
              Steam may restrict purchases to your account’s own region.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
