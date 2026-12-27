import Link from "next/link";
import type { ReactNode } from "react";

import type { HomeIdentity } from "../types";

/**
 * Chrome of the professional page and its privacy notice (ADR-0044). It holds
 * no link to the personal site; the homepage passes the entrance itself.
 */
export function HomeShell({
  identity,
  nav,
  mainClassName,
  footerEnd,
  children,
}: {
  identity: HomeIdentity | null;
  /** `<li>` items of the primary navigation; `null` renders none. */
  nav: ReactNode;
  mainClassName: string;
  footerEnd?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="home">
      <a className="skip-link" href="#content">
        Skip to content
      </a>

      <header className="site-head">
        <div className="site-head__in">
          {identity ? (
            <Link className="site-head__brand" href="/">
              {identity.name}
            </Link>
          ) : null}
          {nav ? (
            <nav aria-label="Primary">
              <ul className="site-head__nav">{nav}</ul>
            </nav>
          ) : null}
        </div>
      </header>

      <main id="content" className={mainClassName}>
        {children}
      </main>

      {identity ? (
        <footer className="site-foot">
          <div className="site-foot__in site-foot__in--split">
            <span>
              © {identity.name}
              <Link className="site-foot__link" href="/privacy">
                Privacy
              </Link>
            </span>
            {footerEnd}
          </div>
        </footer>
      ) : null}
    </div>
  );
}
