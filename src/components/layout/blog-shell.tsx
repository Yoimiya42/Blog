import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Chrome of the personal site. It never links to the homepage, which names the
 * owner (FR-SITE-02).
 */
export function BlogShell({
  brand,
  children,
}: {
  brand: string;
  children: ReactNode;
}) {
  return (
    <div className="blog">
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <header className="site-head">
        <div className="site-head__in">
          <Link className="site-head__brand" href="/blog">
            {brand}
          </Link>
          <nav aria-label="Primary">
            <ul className="site-head__nav">
              <li>
                <Link href="/blog">Writing</Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main className="blog-main" id="content">
        {children}
      </main>
      <footer className="site-foot">
        <div className="site-foot__in">
          © {brand}
          <Link className="site-foot__link" href="/blog/privacy">
            Privacy
          </Link>
        </div>
      </footer>
    </div>
  );
}
