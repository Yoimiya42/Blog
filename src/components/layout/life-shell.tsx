import Link from "next/link";
import type { ReactNode } from "react";

import { siteConfig } from "@/config/site";

/**
 * Chrome of the life list, in Chinese. It shares the look of the blog and, as
 * a personal page, never links to the homepage (FR-SITE-02).
 */
export function LifeShell({
  brand,
  children,
}: {
  brand: string;
  children: ReactNode;
}) {
  return (
    <div className="formal">
      <div className="blog">
        <a className="skip-link" href="#content">
          跳到正文
        </a>
        <header className="site-head">
          <div className="site-head__in">
            <Link
              className="site-head__brand"
              href="/blog"
              hrefLang={siteConfig.locale}
              lang={siteConfig.locale}
            >
              {brand}
            </Link>
          </div>
        </header>
        <main className="blog-main" id="content">
          {children}
        </main>
        <footer className="site-foot">
          <div className="site-foot__in">
            <span lang={siteConfig.locale}>© {brand}</span>
            <Link
              className="site-foot__link"
              href="/blog/privacy"
              hrefLang={siteConfig.locale}
            >
              隐私说明（英文）
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
