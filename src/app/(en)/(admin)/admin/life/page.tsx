import { Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { requireOwner } from "@/features/auth";
import { getItemService, ItemAdminList } from "@/features/item";
import { parsePageNumber } from "@/lib/page-number";

export default async function AdminLifePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireOwner();
  const { page, q } = await searchParams;
  const service = await getItemService();
  const list = await service.listForOwner(
    session,
    parsePageNumber(page),
    typeof q === "string" ? q : "",
  );
  if (!list) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Life list</h1>
        <Link className={buttonVariants()} href="/admin/life/new">
          <Plus />
          New entry
        </Link>
      </div>
      <div className="mt-6">
        <ItemAdminList list={list} />
      </div>
    </div>
  );
}
