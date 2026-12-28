import { ExternalLink } from "lucide-react";

import type { LifeCategory } from "@/config/content-types";

import { itemPath } from "../../schema";
import type { PublicItem } from "../../server/public-item.service";
import { ItemCover } from "./item-cover";
import { ItemDialog } from "./item-dialog";
import {
  creditsOf,
  ItemScore,
  OriginalTitle,
  statusLabel,
  titleOf,
} from "./item-facts";
import { ItemViewings } from "./item-viewings";

/**
 * One entry as a card (FR-LIFE-19): a recommendation, not an encyclopedia
 * entry. The owner's line is its centre (FR-LIFE-05); empty values are left
 * out.
 */
export function ItemCard({
  category,
  item,
  over,
}: {
  category: LifeCategory;
  item: PublicItem;
  /** True for a card opened from a page, which stays behind it. */
  over: boolean;
}) {
  const facts = [
    ...creditsOf(item),
    item.programme?.country || null,
    statusLabel(category, item),
    item.hours === null ? null : `${item.hours} 小时`,
  ].filter((fact) => fact !== null);
  const { programme } = item;

  return (
    <ItemDialog
      listPath={`/life/${category}`}
      over={over}
      path={itemPath(category, item.id)}
      title={item.title}
    >
      <ItemCover
        category={category}
        eager
        item={item}
        sizes="(min-width: 40rem) 13rem, 6rem"
      />
      <div className="life-card__head">
        <h2 className="life-card__title">{titleOf(item)}</h2>
        <OriginalTitle className="life-card__original" item={item} />
        {facts.length > 0 ? (
          <p className="life-card__facts">{facts.join(" · ")}</p>
        ) : null}
        {programme?.movement ? (
          <p className="life-card__facts">{programme.movement}</p>
        ) : null}
        {programme?.performers ? (
          <p className="life-card__facts">演奏：{programme.performers}</p>
        ) : null}
        <ItemScore score={item.score} />
      </div>
      {item.recommendation ? (
        <p className="life-card__line">{item.recommendation}</p>
      ) : null}
      <div className="life-card__foot">
        <ItemViewings category={category} item={item} />
        {item.source ? (
          <p className="life-card__source">
            <a href={item.source.url} rel="noopener noreferrer" target="_blank">
              {category === "music"
                ? `在 ${item.source.name} 上听`
                : `资料来自 ${item.source.name}`}
              <ExternalLink aria-hidden="true" />
            </a>
          </p>
        ) : null}
      </div>
    </ItemDialog>
  );
}

/** A list that was open for a while can still link to a deleted entry. */
export function MissingItemCard({
  category,
  id,
}: {
  category: LifeCategory;
  id: string;
}) {
  return (
    <ItemDialog
      listPath={`/life/${category}`}
      over
      path={itemPath(category, id)}
      title="没有找到"
    >
      <p className="life-card__missing">这条内容已经删除。</p>
    </ItemDialog>
  );
}
