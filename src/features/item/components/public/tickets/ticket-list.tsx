import type { PublicItem } from "../../../server/public-item.service";
import { lastFinished } from "../item-facts";
import { RoomLight } from "./room-light";
import { stockOf, type Stock } from "./stock";
import { Ticket } from "./ticket";

/** The first row of the widest layout. */
const EAGER_COVERS = 2;

interface Group {
  /** Blank for tickets without a date. */
  year: string;
  items: PublicItem[];
}

/** Tickets lie in the order they were torn, so each year is one run. */
function byYear(items: readonly PublicItem[]): Group[] {
  const groups: Group[] = [];
  for (const item of items) {
    const year = lastFinished(item)?.finishedOn?.slice(0, 4) ?? "";
    const last = groups.at(-1);
    if (last?.year === year) last.items.push(item);
    else groups.push({ year, items: [item] });
  }
  return groups;
}

function Legend({ items }: { items: readonly PublicItem[] }) {
  const stocks = new Map<string, Stock>();
  for (const { facts } of items) {
    const stock = stockOf(facts.country);
    if (stock.id !== "none") stocks.set(stock.id, stock);
  }
  // One colour needs no key.
  if (stocks.size < 2) return null;

  return (
    <ul aria-label="票的颜色" className="ticket-key">
      {[...stocks.values()].map(({ id, label }) => (
        <li data-stock={id} key={id}>
          {label}
        </li>
      ))}
    </ul>
  );
}

/** Films and series as ticket stubs in a dark room (Issue #231). */
export function TicketList({
  items,
  isGrouped,
}: {
  items: PublicItem[];
  /** Only the order by date runs through the years. */
  isGrouped: boolean;
}) {
  const groups = isGrouped ? byYear(items) : [{ year: "", items }];
  let order = 0;

  return (
    <div className="tickets">
      <RoomLight />
      <Legend items={items} />
      {groups.map((group) => (
        <section key={group.year || "undated"}>
          {isGrouped ? (
            <h2 className="tickets__year">
              {group.year || "没有日期"}
              <span>{group.items.length} 张</span>
            </h2>
          ) : null}
          <ul className="tickets__grid">
            {group.items.map((item) => (
              <Ticket
                eager={order < EAGER_COVERS}
                item={item}
                key={item.id}
                order={order++}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
