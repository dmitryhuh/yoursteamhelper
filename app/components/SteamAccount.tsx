"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import styles from "./SteamAccount.module.css";
import { useAccount } from "./Providers";

function SteamIcon({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="15.7" cy="7.1" r="4.2" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="15.7" cy="7.1" r="1.65" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="6.2" cy="16.8" r="3.1" stroke="currentColor" strokeWidth="1.7" />
      <path d="m8.8 15.2 3.5-2.1 1.3-2.9M4.2 15.4l3 1.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m7 10 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ExternalIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M14 5h5v5M19 5l-9 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export default function SteamAccount() {
  const { status, profile } = useAccount();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function closeOnOutsideClick(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setLogoutError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      window.location.assign("/");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Could not sign out.");
      setSigningOut(false);
    }
  }

  if (status === "loading") {
    return <span className={styles.accountSkeleton} aria-label="Loading account" />;
  }

  if (status === "guest" || !profile) {
    return (
      <a className={styles.loginButton} href="/api/auth/steam">
        <SteamIcon />
        <span>Sign in with Steam</span>
      </a>
    );
  }

  return (
    <div className={styles.account} ref={menuRef}>
      <button
        className={`${styles.accountTrigger} ${menuOpen ? styles.accountTriggerOpen : ""}`}
        type="button"
        onClick={() => setMenuOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={`Account menu for ${profile.personaName}`}
      >
        {profile.avatar ? (
          <img className={styles.avatar} src={profile.avatar} alt="" />
        ) : (
          <span className={styles.avatarFallback} aria-hidden="true" />
        )}
        <span className={styles.accountName}>{profile.personaName}</span>
        <span className={styles.chevron}><ChevronIcon /></span>
      </button>

      {menuOpen && (
        <div className={styles.dropdown} role="menu">
          <div className={styles.dropdownIdentity}>
            {profile.avatar ? (
              <img className={styles.dropdownAvatar} src={profile.avatar} alt="" />
            ) : (
              <span className={styles.dropdownAvatarFallback} />
            )}
            <div className={styles.dropdownIdentityText}>
              <strong>{profile.personaName}</strong>
              <span>Steam account connected</span>
            </div>
          </div>
          <div className={styles.dropdownRule} />
          <Link className={styles.dropdownLink} href="/profile" role="menuitem" onClick={() => setMenuOpen(false)}>
            My profile
          </Link>
          <a
            className={styles.dropdownLink}
            href={profile.profileUrl}
            target="_blank"
            rel="noreferrer"
            role="menuitem"
            onClick={() => setMenuOpen(false)}
          >
            View Steam profile <ExternalIcon />
          </a>
          <div className={styles.dropdownRule} />
          {logoutError && <p className={styles.logoutError} role="alert">{logoutError}</p>}
          <button className={styles.signOutButton} type="button" onClick={signOut} disabled={signingOut} role="menuitem">
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}
