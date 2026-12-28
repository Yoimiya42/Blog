import type { Metadata } from "next";

export const metadata: Metadata = { title: "没有找到" };

/**
 * A missing life list entry. An address that matches no route at all gets the
 * shared English page instead (ADR-0047).
 */
export default function LifeNotFound() {
  return (
    <div className="blog-page">
      <p className="blog-page__eyebrow">404</p>
      <h1 className="blog-page__title">没有找到这个页面</h1>
      <p>地址可能输错了，或者内容已经删除。</p>
    </div>
  );
}
