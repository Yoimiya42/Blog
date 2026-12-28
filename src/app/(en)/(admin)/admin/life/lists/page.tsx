import { requireOwner } from "@/features/auth";
import {
  CollectionAdminList,
  getCollectionService,
  LifeAdminHead,
} from "@/features/item";

export default async function AdminCollectionsPage() {
  const session = await requireOwner();
  const collections = await (await getCollectionService()).list(session);

  return (
    <div className="mx-auto max-w-2xl">
      <LifeAdminHead view="collections" />
      <div className="mt-6">
        <CollectionAdminList collections={collections} />
      </div>
    </div>
  );
}
