/**
 * Identity of the personal site: the blog, Moments, and the admin. It must not
 * name the owner (FR-SITE-02). The homepage uses `homeContent` instead.
 */
export const siteConfig = {
  name: "Yoimiya's Blog",
  description: "Personal site and technical blog.",
  locale: "en",
  /** Shown on the personal privacy notice; `null` until OQ-14 is settled. */
  contactEmail: null as string | null,
} as const;
