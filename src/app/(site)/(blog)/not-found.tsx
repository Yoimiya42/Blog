import type { Metadata } from "next";

export const metadata: Metadata = { title: "Not found" };

/** A missing post, tag, or page of results. The shell leads back to the blog. */
export default function BlogNotFound() {
  return (
    <div className="blog-page">
      <p className="blog-page__eyebrow">404</p>
      <h1 className="blog-page__title">Page not found</h1>
      <p>The address may be mistyped, or the page has moved.</p>
    </div>
  );
}
