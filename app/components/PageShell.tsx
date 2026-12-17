import type { ReactNode } from "react";
import SiteHeader from "./SiteHeader";

export default function PageShell({
  children,
  contentClassName = "",
}: {
  children: ReactNode;
  contentClassName?: string;
}) {
  return (
    <main className="app-shell">
      <SiteHeader />
      <div className={`content ${contentClassName}`}>
        {children}
        <footer className="site-footer">
          <span>YourSteamHelper</span>
          <span>
            Not affiliated with Valve Corporation. Rates by{" "}
            <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
              ExchangeRate-API
            </a>
            .
          </span>
        </footer>
      </div>
    </main>
  );
}
