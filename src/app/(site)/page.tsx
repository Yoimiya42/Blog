import type { Metadata } from "next";

import {
  HomePage,
  homeContent,
  homeShare,
  type HomePostSummary,
} from "@/features/home";
import { getPublicPostService, toCalendarDate } from "@/features/post";

const RECENT_POST_COUNT = 3;

const { image } = homeShare;

// The root layout carries the personal site's name and blocks indexing.
// Share metadata stays on this page: a layout or an `opengraph-image` file
// would pass it on to the personal pages below (FR-SITE-02).
export const metadata: Metadata = {
  title: homeContent.identity?.name,
  description: homeContent.identity?.tagline,
  robots: { index: true, follow: true },
  metadataBase: new URL(homeShare.origin),
  openGraph: {
    type: "website",
    url: "/",
    title: homeContent.identity?.name,
    description: homeContent.identity?.tagline,
    images: [
      {
        url: image.path,
        width: image.width,
        height: image.height,
        alt: homeContent.identity?.name,
      },
    ],
  },
};

// Posts come from D1 on every request. Without this the build would prerender
// the page once, when the Workers bindings are unavailable.
export const dynamic = "force-dynamic";

/**
 * The homepage must render even when the post read fails: the Writing section
 * hides itself when the list is empty.
 */
async function loadRecentPosts(): Promise<HomePostSummary[]> {
  try {
    const service = await getPublicPostService();
    const posts = await service.latest(RECENT_POST_COUNT);

    return posts.map((post) => ({
      title: post.title,
      href: `/blog/${post.slug}`,
      publishedOn: toCalendarDate(post.publishedAt),
      readingMinutes: post.readingMinutes,
    }));
  } catch (error) {
    console.error("Recent posts are unavailable", error);

    return [];
  }
}

export default async function Home() {
  return <HomePage content={homeContent} posts={await loadRecentPosts()} />;
}
