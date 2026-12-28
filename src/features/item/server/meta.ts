import { FACT_FIELDS, type ItemDetails, type ItemFacts } from "../schema";

/** Display-only fields. The service has checked them (ADR-0048). */
interface ItemMeta extends Partial<ItemFacts> {
  hours?: number;
}

/** Reads the `meta` column of an entry. */
export function readMeta(raw: string): Pick<ItemDetails, "hours" | "facts"> {
  const { hours = null, ...meta } = JSON.parse(raw) as ItemMeta;

  return {
    hours,
    facts: Object.fromEntries(
      FACT_FIELDS.map((field) => [field, meta[field] ?? ""]),
    ) as ItemFacts,
  };
}

/** Merged into what is stored: a null removes its field. */
export function toMetaPatch({
  hours,
  facts,
}: Pick<ItemDetails, "hours"> & { facts: Partial<ItemFacts> }): string {
  return JSON.stringify({
    hours,
    ...Object.fromEntries(
      FACT_FIELDS.map((field) => [field, facts[field] || null]),
    ),
  });
}
