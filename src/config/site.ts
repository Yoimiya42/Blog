/**
 * Identity of the personal site: the blog, Moments, and the admin. It must not
 * name the owner (FR-SITE-02). The homepage uses `homeContent` instead.
 */
export const siteConfig = {
  name: "Yoimiya's Blog",
  description: "Personal site and technical blog.",
  locale: "en",
  /** Language of every page below `/life` (ADR-0047). */
  lifeLocale: "zh-Hans",
  /** Public contact on the personal privacy notice. Never the homepage's. */
  contactEmail: "yoimiyacyy@gmail.com",
} as const;

/**
 * Adds the admin to a phone's home screen (FR-ADMIN-15). Only the admin and
 * `/login` use it, so no other page offers to install the admin. The manifest
 * opens `/login`: without a session `/admin` answers 404, and the installed
 * app has no address bar to leave that page.
 */
export const adminAppMetadata = {
  manifest: "/admin.webmanifest",
  appleWebApp: { capable: true, title: "Blog Admin" },
} as const;
