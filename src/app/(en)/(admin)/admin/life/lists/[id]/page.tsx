import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { requireOwner } from "@/features/auth";
import {
  CollectionForm,
  DeleteCollectionButton,
  getCollectionService,
  toItemVersion,
} from "@/features/item";

export default async function EditCollectionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireOwner();
  const { id } = await params;
  const service = await getCollectionService();
  const [collection, works] = await Promise.all([
    service.get(session, id),
    service.listWorks(session),
  ]);
  if (!collection) notFound();
  const { category, title, description, ranked, entries } = collection;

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
        <h1 className="flex-1 text-2xl font-semibold tracking-tight">
          Edit collection
        </h1>
        <DeleteCollectionButton
          collectionId={collection.id}
          returnTo="/admin/life/lists"
        />
      </div>
      <CollectionForm
        collection={{
          id: collection.id,
          version: toItemVersion(collection.updatedAt),
          values: { category, title, description, ranked, entries },
        }}
        key={collection.id}
        works={works}
      />
    </div>
  );
}
