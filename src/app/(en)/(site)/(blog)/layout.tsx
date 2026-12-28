import { BlogShell } from "@/components/layout/blog-shell";
import { siteConfig } from "@/config/site";

import "@/styles/blog.css";

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <BlogShell brand={siteConfig.name}>{children}</BlogShell>;
}
