/**
 * Parts of the personal site that link to each other (FR-SITE-06). The
 * homepage is not one of them: no personal page links there (FR-SITE-02).
 */
export const personalSections = {
  blog: { path: "/blog", locale: "en" },
  moments: { path: "/moments", locale: "en" },
  // The first category stands for the list until it has a home (FR-LIFE-18).
  life: { path: "/life/movies", locale: "zh-Hans" },
} as const;

export type PersonalSection = keyof typeof personalSections;

/** Each page names the sections in its own language. */
export const personalNavigation = {
  en: {
    label: "Primary",
    sections: { blog: "Writing", moments: "Moments", life: "Life" },
  },
  "zh-Hans": {
    label: "主导航",
    sections: { blog: "博客", moments: "动态", life: "生活" },
  },
} as const satisfies Record<
  string,
  { label: string; sections: Record<PersonalSection, string> }
>;

export type PersonalLocale = keyof typeof personalNavigation;
