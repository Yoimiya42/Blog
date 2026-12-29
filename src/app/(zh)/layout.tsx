import type { Metadata } from "next";
import type { ReactNode } from "react";

import { LifeShell } from "@/components/layout/life-shell";
import { MissingFilesScript } from "@/components/layout/missing-files";
import { siteConfig } from "@/config/site";
import { hasPublicItems } from "@/features/item";

import "../globals.css";
import "@/styles/formal.css";
import "@/styles/blog.css";
import "@/styles/life.css";
import "@/styles/tickets.css";
import "@/styles/reading.css";
import "@/styles/games.css";
import "@/styles/home.css";
import "@/styles/poster.css";
import "@/styles/music.css";

export const metadata: Metadata = {
  title: siteConfig.name,
  description: "看过、读过和玩过的作品。",
  // The same rule as the English root: personal pages stay out of search
  // until they have their own domain (FR-SITE-03).
  robots: { index: false, follow: false },
};

/**
 * Root layout of every page below `/life`. A second root layout is the only
 * way to declare another document language, so moving between the two loads
 * the whole page (ADR-0047).
 */
export default async function ChineseRootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang={siteConfig.lifeLocale}>
      <head>
        <MissingFilesScript />
      </head>
      <body>
        <LifeShell brand={siteConfig.name} hasLife={await hasPublicItems()}>
          {children}
        </LifeShell>
      </body>
    </html>
  );
}
