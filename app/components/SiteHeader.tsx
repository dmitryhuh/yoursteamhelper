"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import SteamAccount from "./SteamAccount";
import { usePrefs } from "./Providers";

export default function SiteHeader() {
  const pathname = usePathname();
  const { saved, ready } = usePrefs();

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="YourSteamHelper — Home">
          <img className="brand-logo" src="/ylogo.png" alt="YourSteamHelper" />
        </Link>
        <nav className="main-nav" aria-label="Primary navigation">
          <Link
            className={`nav-item ${pathname === "/" ? "current" : ""}`}
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
          >
            <Icon name="tag" size={15} />
            <span>Deals</span>
          </Link>
          <Link
            className={`nav-item ${pathname === "/saved" ? "current" : ""}`}
            href="/saved"
            aria-current={pathname === "/saved" ? "page" : undefined}
          >
            <Icon name="bookmark" size={15} />
            <span>Saved</span>
            {ready && <span className="nav-count">{saved.length}</span>}
          </Link>
          <Link
            className={`nav-item ${pathname === "/profile" ? "current" : ""}`}
            href="/profile"
            aria-current={pathname === "/profile" ? "page" : undefined}
          >
            <Icon name="user" size={15} />
            <span>Profile</span>
          </Link>
        </nav>
        <SteamAccount />
      </div>
    </header>
  );
}
