"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import PageShell from "../components/PageShell";
import { useAccount } from "../components/Providers";
import { formatHours } from "@/lib/utils";
import styles from "./profile.module.css";

const PAGE_SIZE = 100;

const ERROR_MESSAGES: Record<string, string> = {
  steam_api_key_missing: "STEAM_API_KEY is not configured on the server (.env.local).",
  steam_library_unavailable: "Steam is not responding right now. Please try again later.",
  steam_library_request_failed: "Could not reach Steam. Please try again later.",
};

function SteamMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="15.7" cy="7.1" r="4.2" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="15.7" cy="7.1" r="1.65" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="6.2" cy="16.8" r="3.1" stroke="currentColor" strokeWidth="1.7" />
      <path d="m8.8 15.2 3.5-2.1 1.3-2.9M4.2 15.4l3 1.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export default function ProfilePage() {
  const { status, profile, library, libraryError } = useAccount();
  const [libraryQuery, setLibraryQuery] = useState("");
  const [librarySort, setLibrarySort] = useState<"playtime" | "name">("playtime");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const games = useMemo(() => library?.games ?? [], [library]);

  const filteredGames = useMemo(() => {
    const normalizedQuery = libraryQuery.trim().toLowerCase();
    const filtered = games.filter((game) => game.name.toLowerCase().includes(normalizedQuery));
    if (librarySort === "name") return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    return [...filtered].sort((a, b) => b.playtimeForever - a.playtimeForever);
  }, [games, libraryQuery, librarySort]);

  const shownGames = filteredGames.slice(0, limit);
  const totalPlaytime = useMemo(() => games.reduce((total, game) => total + game.playtimeForever, 0), [games]);
  const neverPlayed = useMemo(() => games.filter((game) => game.playtimeForever === 0).length, [games]);

  if (status === "loading") {
    return (
      <PageShell contentClassName={styles.pageContent}>
        <div className={styles.loadingPanel}>
          <span className={styles.loadingLine} />
          <span className={styles.loadingLineShort} />
          <span className={styles.loadingLineLarge} />
          <span className={styles.loadingLineLarge} />
        </div>
      </PageShell>
    );
  }

  if (status === "guest" || !profile) {
    return (
      <PageShell contentClassName={styles.pageContent}>
        <section className={styles.messagePanel}>
          <div className={styles.messageIcon}><SteamMark /></div>
          <h1>Sign in required</h1>
          <p>Connect your Steam account to view your profile and game library.</p>
          <a className={styles.primaryAction} href="/api/auth/steam">Sign in with Steam</a>
          <Link className={styles.backLink} href="/">Back to deals</Link>
        </section>
      </PageShell>
    );
  }

  const libraryVisible = library?.visible ?? null;

  return (
    <PageShell contentClassName={styles.pageContent}>
      <section className={`page-heading ${styles.heading}`}>
        <div>
          <span className={styles.eyebrow}>YOUR ACCOUNT</span>
          <h1>Profile</h1>
        </div>
        <a className={styles.steamProfileLink} href={profile.profileUrl} target="_blank" rel="noreferrer">
          <span>View Steam profile</span>
          <SteamMark />
        </a>
      </section>

      <section className={styles.overview} aria-label="Steam account overview">
        <div className={styles.identity}>
          {profile.avatar ? (
            <img className={styles.profileAvatar} src={profile.avatar} alt={`${profile.personaName} avatar`} />
          ) : (
            <span className={styles.profileAvatarFallback} />
          )}
          <div className={styles.identityDetails}>
            <h2>{profile.personaName}</h2>
            <span className={styles.steamId}>Steam ID: {profile.steamId}</span>
            <span className={`${styles.status} ${profile.personaState === 1 ? styles.online : ""}`}>
              <i />
              {profile.personaState === 1 ? "Online" : "Offline"}
            </span>
          </div>
        </div>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <strong>{libraryVisible ? (library?.gameCount ?? 0).toLocaleString("en-US") : "—"}</strong>
            <span>Games owned</span>
          </div>
          <div className={styles.stat}>
            <strong>{libraryVisible ? formatHours(totalPlaytime) : "—"}</strong>
            <span>Total playtime</span>
          </div>
          <div className={styles.stat}>
            <strong>{libraryVisible ? neverPlayed.toLocaleString("en-US") : "—"}</strong>
            <span>Never played</span>
          </div>
        </div>
      </section>

      <section className={styles.librarySection} aria-labelledby="library-title">
        <div className={styles.libraryHeading}>
          <div>
            <span className={styles.eyebrow}>STEAM ACCOUNT</span>
            <h2 id="library-title">Game library</h2>
          </div>
          {libraryVisible && (
            <span className={styles.libraryCount}>{(library?.gameCount ?? 0).toLocaleString("en-US")} games</span>
          )}
        </div>

        {libraryError ? (
          <div className={styles.libraryState}>
            <h3>Could not load your library</h3>
            <p>{ERROR_MESSAGES[libraryError] ?? "Something went wrong. Please try again."}</p>
          </div>
        ) : library === null ? (
          <div className={styles.libraryState}>Loading game library…</div>
        ) : libraryVisible === false ? (
          <div className={styles.libraryState}>
            <h3>Game details are private</h3>
            <p>
              Your Steam account is connected, but Steam is not sharing your game library with this site.
              Set <strong>Game details</strong> to Public in your Steam privacy settings, then reload this page.
            </p>
            <a href="https://steamcommunity.com/my/edit/settings" target="_blank" rel="noreferrer">
              Open Steam privacy settings
            </a>
          </div>
        ) : games.length === 0 ? (
          <div className={styles.libraryState}>Your library is public, but there are no games in it yet.</div>
        ) : (
          <>
            <div className={styles.libraryToolbar}>
              <label className={styles.librarySearch}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="10.8" cy="10.8" r="6.5" stroke="currentColor" strokeWidth="1.7" />
                  <path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
                <input
                  value={libraryQuery}
                  onChange={(event) => {
                    setLibraryQuery(event.target.value);
                    setLimit(PAGE_SIZE);
                  }}
                  placeholder="Search your games..."
                  aria-label="Search your game library"
                />
              </label>
              <label className={styles.librarySort}>
                <span>Sort by</span>
                <select value={librarySort} onChange={(event) => setLibrarySort(event.target.value as "playtime" | "name")}>
                  <option value="playtime">Most played</option>
                  <option value="name">Name A–Z</option>
                </select>
              </label>
              <span className={styles.visibleCount}>
                {shownGames.length} of {filteredGames.length} shown
              </span>
            </div>

            {shownGames.length > 0 ? (
              <>
                <div className={styles.gameList}>
                  {shownGames.map((game) => (
                    <a
                      className={styles.gameRow}
                      href={`https://store.steampowered.com/app/${game.appId}/`}
                      key={game.appId}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <span className={styles.gameIcon}>
                        {game.icon ? <img src={game.icon} alt="" loading="lazy" /> : <i />}
                      </span>
                      <span className={styles.gameName}>{game.name}</span>
                      <span className={styles.gamePlaytime}>{formatHours(game.playtimeForever)}</span>
                      <span className={styles.gameArrow} aria-hidden="true">↗</span>
                    </a>
                  ))}
                </div>
                {filteredGames.length > shownGames.length && (
                  <div className="load-more">
                    <button type="button" onClick={() => setLimit((value) => value + PAGE_SIZE)}>
                      Show more
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className={styles.libraryState}>No games match “{libraryQuery}”.</div>
            )}
          </>
        )}
      </section>
    </PageShell>
  );
}
