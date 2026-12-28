import type { Metadata } from "next";

import { siteConfig } from "@/config/site";
import { BLOG_VIEW_COOKIE, VISITOR_COOKIE } from "@/features/post";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What this site collects, why, and for how long.",
};

const UPDATED = "2026-12-28";

/**
 * PRD 6.5 privacy notice of the personal site; the homepage has its own
 * (FR-SITE-01). Every period here is enforced in code: cookie
 * lifetimes in their options, deletions by the daily purge (ADR-0043), and
 * backups by the bucket's lifecycle rule (ADR-0049). Change both together.
 */
export default function PrivacyPage() {
  const email = siteConfig.contactEmail;

  return (
    <article className="notice">
      <p className="notice__updated">Last updated {UPDATED}</p>
      <h1 className="notice__title">Privacy</h1>
      <div className="notice__body">
        <p>
          This is a personal site. Its owner decides what it collects. It has no
          analytics, advertising, tracking, or third-party scripts and fonts.
          You can read every page without an account.
        </p>

        <h2>What is collected</h2>
        <ul>
          <li>
            <strong>View counts.</strong> Opening a post adds one to its
            counter. Nothing about you is stored.
          </li>
          <li>
            <strong>Likes.</strong> Your first like sets a{" "}
            <code>{VISITOR_COOKIE}</code> cookie holding a random identifier.
            The site stores that identifier with the post and the time, so it
            remembers your likes. The cookie lasts one year. Removing a like
            deletes its record.
          </li>
          <li>
            <strong>Abuse limits.</strong> Likes and sign-in requests are
            limited per network address. Likes store a one-way hash of your IP
            address; sign-in requests store the address itself. Both are deleted
            within two days.
          </li>
          <li>
            <strong>Blog view choice.</strong> Switching the blog list view sets
            a <code>{BLOG_VIEW_COOKIE}</code> cookie with that choice only. It
            lasts one year.
          </li>
          <li>
            <strong>Sign-in.</strong> Only the site owner can sign in. An email
            address typed into the sign-in form receives no mail; any sign-in
            code record expires after 10 minutes and is deleted within a day.
            The owner&apos;s session records the IP address and browser used.
          </li>
          <li>
            <strong>Server logs.</strong> The site runs on Cloudflare Workers.
            Cloudflare logs each request, which can include your IP address and
            browser, and keeps those logs for up to seven days.
          </li>
          <li>
            <strong>Backups.</strong> The database is copied to private storage
            every week, and each copy is deleted after 90 days. A copy includes
            likes, so a like you remove can stay in older copies until then.
            Sign-in codes, sessions, and network addresses are never copied.
          </li>
          <li>
            <strong>Photos.</strong> Location data is removed from every
            uploaded image before it is stored.
          </li>
        </ul>

        <h2>Why</h2>
        <p>
          The cookies and records above exist only to run the feature you use:
          counting views, remembering likes, and stopping abuse. They are
          strictly necessary, so the site shows no consent banner. Nothing is
          sold, shared for marketing, or used to profile you.
        </p>

        <h2>Where</h2>
        <p>
          Data is stored and processed by Cloudflare, which hosts the site and
          its database.
        </p>

        <h2>Your choices</h2>
        <ul>
          <li>Remove a like with the same button that added it.</li>
          <li>
            Delete this site&apos;s cookies in your browser. Your likes then
            stay counted but are no longer linked to you.
          </li>
          <li>
            For access to or deletion of any data about you, email{" "}
            <a href={`mailto:${email}`}>{email}</a>. You may also complain to
            your data protection authority; in the UK this is the ICO.
          </li>
        </ul>
      </div>
    </article>
  );
}
