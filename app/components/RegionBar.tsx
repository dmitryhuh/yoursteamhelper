"use client";

import Icon from "./Icon";
import { useRates, usePrefs } from "./Providers";
import { CURRENCIES, REGIONS } from "@/lib/regions";
import { timeAgo } from "@/lib/utils";

export default function RegionBar() {
  const { cc, setCc, display, setDisplay } = usePrefs();
  const { rates, updatedAt } = useRates();
  const ratesReady = Boolean(rates);

  return (
    <div className="region-bar">
      <label className="bar-field">
        <span>Store region</span>
        <span className="select-wrap">
          <select value={cc} onChange={(event) => setCc(event.target.value)} aria-label="Store region">
            {REGIONS.map((region) => (
              <option key={region.cc} value={region.cc}>
                {region.flag} {region.name} · {region.currency}
              </option>
            ))}
          </select>
          <Icon name="chevron" size={15} />
        </span>
      </label>

      <label className="bar-field">
        <span>Show also in</span>
        <span className="select-wrap">
          <select
            value={display}
            onChange={(event) => setDisplay(event.target.value)}
            aria-label="Convert prices to"
            disabled={!ratesReady}
          >
            <option value="same">Region currency only</option>
            {CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                ≈ {currency}
              </option>
            ))}
          </select>
          <Icon name="chevron" size={15} />
        </span>
      </label>

      <span className="bar-hint">
        {ratesReady
          ? `Rates updated ${updatedAt ? timeAgo(updatedAt) : "recently"}`
          : "Exchange rates unavailable"}
      </span>
    </div>
  );
}
