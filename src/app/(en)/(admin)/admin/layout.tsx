import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AdminCommandPalette } from "@/components/layout/admin-command-palette";
import { adminAppMetadata } from "@/config/site";
import { AdminShell, requireOwner } from "@/features/auth";
import { listPostsForCommandAction } from "@/features/post";

export const metadata: Metadata = {
  title: "Admin",
  ...adminAppMetadata,
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireOwner();

  return (
    <AdminShell
      search={<AdminCommandPalette loadPosts={listPostsForCommandAction} />}
    >
      {children}
    </AdminShell>
  );
}
