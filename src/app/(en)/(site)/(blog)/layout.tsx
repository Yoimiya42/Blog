import { BlogShell } from "@/components/layout/blog-shell";
import { siteConfig } from "@/config/site";
import { hasPublicItems } from "@/features/item";

import "@/styles/blog.css";

export default async function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <BlogShell brand={siteConfig.name} hasLife={await hasPublicItems()}>
      {children}
    </BlogShell>
  );
}
