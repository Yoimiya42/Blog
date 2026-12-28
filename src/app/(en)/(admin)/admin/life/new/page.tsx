import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { requireOwner } from "@/features/auth";
import { getItemService, ItemForm } from "@/features/item";
import { MEDIA_UPLOAD_CONFIG } from "@/features/media";
import { TAGS_PER_POST_MAX } from "@/features/tag";

export default async function NewLifeEntryPage() {
  const session = await requireOwner();
  const tags = await (await getItemService()).listTags(session);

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
        <h1 className="text-2xl font-semibold tracking-tight">New entry</h1>
      </div>
      <ItemForm
        coverUpload={MEDIA_UPLOAD_CONFIG}
        tagLimit={TAGS_PER_POST_MAX}
        tagSuggestions={tags}
      />
    </div>
  );
}
