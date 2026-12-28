"use client";

import { deleteCollectionAction } from "../server/collection.actions";
import { collectionCopyKey } from "./collection-local-copy";
import { DeleteButton } from "./delete-button";

/** FR-ADMIN-34. */
export function DeleteCollectionButton({
  collectionId,
  returnTo,
}: {
  collectionId: string;
  returnTo?: string;
}) {
  return (
    <DeleteButton
      copyKey={collectionCopyKey(collectionId)}
      label="Delete collection"
      onDelete={() => deleteCollectionAction(collectionId)}
      question="Delete this collection? Its works stay in the life list."
      returnTo={returnTo}
    />
  );
}
