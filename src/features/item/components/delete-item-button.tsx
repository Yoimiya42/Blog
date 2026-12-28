"use client";

import { deleteItemAction } from "../server/item.actions";
import { DeleteButton } from "./delete-button";
import { itemCopyKey } from "./item-local-copy";

/** FR-ADMIN-12. */
export function DeleteItemButton({
  itemId,
  returnTo,
}: {
  itemId: string;
  returnTo?: string;
}) {
  return (
    <DeleteButton
      copyKey={itemCopyKey(itemId)}
      label="Delete entry"
      onDelete={() => deleteItemAction(itemId)}
      question="Delete this entry? It leaves the life list."
      returnTo={returnTo}
    />
  );
}
