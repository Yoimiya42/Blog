import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { requireOwner } from "@/features/auth";
import { CollectionForm, getCollectionService } from "@/features/item";

export default async function NewCollectionPage() {
  const session = await requireOwner();
  const works = await (await getCollectionService()).listWorks(session);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center gap-2">
        <Link
          aria-label="Back to the collections"
          className={buttonVariants({
            variant: "ghost",
            size: "icon",
            className: "size-11",
          })}
          href="/admin/life/lists"
          title="Back to the collections"
        >
          <ArrowLeft />
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          New collection
        </h1>
      </div>
      <CollectionForm works={works} />
    </div>
  );
}
