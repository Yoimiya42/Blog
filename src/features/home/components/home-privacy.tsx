import Link from "next/link";

import type { HomeContent } from "../types";
import { HomeShell } from "./home-shell";

const UPDATED = "2026-12-27";

/**
 * Privacy notice of the professional page only (FR-SITE-01, PRD 6.5). The
 * personal site has its own. Change both when the log retention changes.
 */
export function HomePrivacyPage({
  content: { identity, contact },
}: {
  content: Pick<HomeContent, "identity" | "contact">;
}) {
  return (
    <HomeShell
      identity={identity}
      mainClassName="notice-main"
      nav={
        <li>
          <Link href="/">Home</Link>
        </li>
      }
    >
      <article className="notice">
        <p className="notice__updated">Last updated {UPDATED}</p>
        <h1 className="notice__title">Privacy</h1>
        <div className="notice__body">
          <p>
            This notice covers the homepage of {identity?.name ?? "the owner"},
            who decides what it collects. The homepage sets no cookies and has
            no accounts, forms, analytics, advertising, tracking, or third-party
            scripts and fonts.
          </p>

          <h2>What is collected</h2>
          <p>
            <strong>Server logs only.</strong> The homepage runs on Cloudflare
            Workers. Cloudflare logs each request, which can include your IP
            address and browser, and keeps those logs for up to seven days.
          </p>

          <h2>Why</h2>
          <p>
            The logs show faults and abuse, so the page stays available. Nothing
            is sold, shared for marketing, or used to profile you.
          </p>

          <h2>Where</h2>
          <p>Cloudflare hosts the homepage and stores the logs.</p>

          {contact ? (
            <>
              <h2>Your choices</h2>
              <p>
                For access to or deletion of any data about you, email{" "}
                <a href={`mailto:${contact.email}`}>{contact.email}</a>. You may
                also complain to your data protection authority; in the UK this
                is the ICO.
              </p>
            </>
          ) : null}
        </div>
      </article>
    </HomeShell>
  );
}
