import type { Metadata } from "next";

import { MissingFilesScript } from "@/components/layout/missing-files";
import { siteConfig } from "@/config/site";

import "../globals.css";

export const metadata: Metadata = {
  title: siteConfig.name,
  description: siteConfig.description,
  // Personal pages stay out of search until they have their own domain, so a
  // new page is private by default. The homepage and its notice opt in
  // (FR-SITE-03).
  robots: { index: false, follow: false },
};

/** Root layout of every page outside `/life`, which has its own (ADR-0047). */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={siteConfig.locale}>
      <head>
        <MissingFilesScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
