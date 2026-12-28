import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { requireOwner } from "@/features/auth";
import {
  DeleteItemButton,
  getItemService,
  ItemForm,
  toItemInput,
  toItemVersion,
} from "@/features/item";
import { getMediaService, MEDIA_UPLOAD_CONFIG } from "@/features/media";
import { TAGS_PER_POST_MAX } from "@/features/tag";

export default async function EditLifeEntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireOwner();
  const { id } = await params;
  const service = await getItemService();
  const [item, tags] = await Promise.all([
    service.get(session, id),
    service.listTags(session),
  ]);
  if (!item) notFound();
  const covers = item.coverId
    ? await (await getMediaService()).resolveCovers([item.coverId])
    : {};

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center gap-2">
        <Link
          aria-label="Back to the life list"
          className={buttonVariants({
            variant: "ghost",
            size: "icon",
            className: "size-11",
          })}
          href="/admin/life"
          title="Back to the life list"
        >
          <ArrowLeft />
        </Link>
        <h1 className="flex-1 text-2xl font-semibold tracking-tight">
          Edit entry
        </h1>
        <DeleteItemButton itemId={item.id} returnTo="/admin/life" />
      </div>
      <ItemForm
        // One entry can lead to another: a work already in the list opens it.
        key={item.id}
        item={{
          id: item.id,
          version: toItemVersion(item.updatedAt),
          values: toItemInput(item),
          work: item.work,
          coverUrl: item.coverId
            ? (covers[item.coverId]?.thumbnailUrl ?? null)
            : null,
        }}
        coverUpload={MEDIA_UPLOAD_CONFIG}
        tagLimit={TAGS_PER_POST_MAX}
        tagSuggestions={tags}
      />
    </div>
  );
}
