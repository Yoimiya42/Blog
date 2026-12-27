/**
 * Identity of the personal site: the blog, Moments, and the admin. It must not
 * name the owner (FR-SITE-02). The homepage uses `homeContent` instead.
 */
export const siteConfig = {
  name: "Yoimiya's Blog",
  description: "Personal site and technical blog.",
  locale: "en",
  /** Public contact on the personal privacy notice. Never the homepage's. */
  contactEmail: "yoimiyacyy@gmail.com",
} as const;
