"use client";

import { useState, type CSSProperties } from "react";
import Icon from "./Icon";
import { useApprox, usePrefs } from "./Providers";
import { formatMoney } from "@/lib/money";
import { coverApiUrl } from "@/lib/types";

type Props = {
  id: number;
  title: string;
  price: number | null; // минорные единицы; null — цены нет (бесплатно/недоступно)
  oldPrice?: number;
  discount?: number;
  currency?: string;
  owned?: boolean;
  windows?: boolean;
  mac?: boolean;
  linux?: boolean;
  image?: string;
  index?: number;
  onCompare: (game: { id: number; title: string }) => void;
};

export default function GameRow({
  id,
  title,
  price,
  oldPrice,
  discount = 0,
  currency = "USD",
  owned,
  windows,
  mac,
  linux,
  image,
  index = 0,
  onCompare,
}: Props) {
  const { isSaved, toggleSaved } = usePrefs();
  const approx = useApprox();
  const saved = isSaved(id);
  // Цепочка источников: адрес из Steam → серверный резолвер → заглушка.
  const [stage, setStage] = useState(0);
  const sources = image ? [image, coverApiUrl(id)] : [coverApiUrl(id)];
  const src = sources[stage];
  const steamUrl = `https://store.steampowered.com/app/${id}/`;
  const platforms = [windows && "Win", mac && "Mac", linux && "Linux"].filter(Boolean).join(" · ");

  return (
    <article
      className={`game-row ${saved ? "is-saved" : ""}`}
      style={{ "--row-index": index } as CSSProperties}
    >
      <a className="game-cover" href={steamUrl} target="_blank" rel="noreferrer" aria-label={`Open ${title} on Steam`}>
        {src ? (
          <img
            key={src}
            src={src}
            alt={title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setStage((value) => value + 1)}
          />
        ) : (
          <span className="cover-fallback" aria-hidden="true">
            {title.trim().charAt(0).toUpperCase() || "?"}
          </span>
        )}
      </a>

      <div className="game-information">
        <a className="game-name" href={steamUrl} target="_blank" rel="noreferrer">
          {title}
        </a>
        <div className="game-details">
          {owned && (
            <span className="owned-pill">
              <Icon name="check" size={11} /> In library
            </span>
          )}
          <span className="app-id">#{id}</span>
          {platforms && <span className="platform-text">{platforms}</span>}
        </div>
      </div>

      <div className={`discount-value ${discount > 0 ? "" : "is-empty"}`} aria-hidden={discount > 0 ? undefined : true}>
        {discount > 0 ? `−${discount}%` : "−00%"}
      </div>

      <div className="price-information">
        {price === null ? (
          <strong className="current-price">—</strong>
        ) : (
          <>
            <strong className="current-price">{formatMoney(price, currency)}</strong>
            {discount > 0 && oldPrice !== undefined && (
              <del className="old-price">{formatMoney(oldPrice, currency)}</del>
            )}
            {approx(price, currency) && <span className="approx-price">{approx(price, currency)}</span>}
          </>
        )}
      </div>

      <div className="row-actions">
        <button
          type="button"
          className={`save-game ${saved ? "saved" : ""}`}
          onClick={() => toggleSaved({ id, title, image })}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
          title={saved ? "Remove" : "Save"}
        >
          <Icon name="bookmark" size={16} />
        </button>
        <button
          type="button"
          className="save-game"
          onClick={() => onCompare({ id, title })}
          aria-label={`Compare ${title} prices across regions`}
          title="Compare regions"
        >
          <Icon name="compare" size={16} />
        </button>
        <a className="open-steam" href={steamUrl} target="_blank" rel="noreferrer" aria-label={`Open ${title} on Steam`}>
          <span>Steam</span>
          <Icon name="external" size={14} />
        </a>
      </div>
    </article>
  );
}
