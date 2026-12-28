import { notFound } from "next/navigation";

import { requireOwner } from "@/features/auth";
import { getItemService, ItemAdminList, LifeAdminHead } from "@/features/item";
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
      <LifeAdminHead view="entries" />
      <div className="mt-6">
        <ItemAdminList list={list} />
      </div>
    </div>
  );
}
