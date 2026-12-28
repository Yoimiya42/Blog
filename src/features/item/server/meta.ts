import {
  PROGRAMME_FIELDS,
  type ItemDetails,
  type ItemProgramme,
} from "../schema";

/** Display-only fields. The service has checked them (ADR-0048). */
interface ItemMeta extends Partial<ItemProgramme> {
  hours?: number;
}

/** Reads the `meta` column of an entry. */
export function readMeta(type: string, raw: string) {
  const { hours = null, ...meta } = JSON.parse(raw) as ItemMeta;
  const programme = Object.fromEntries(
    PROGRAMME_FIELDS.map((field) => [field, meta[field] ?? ""]),
  ) as ItemProgramme;

  return { hours, programme: type === "CLASSICAL" ? programme : null };
}

/** Merged into what is stored: a null removes its field. */
export function toMetaPatch({
  hours,
  programme,
}: Pick<ItemDetails, "hours" | "programme">): string {
  return JSON.stringify({
    hours,
    ...Object.fromEntries(
      PROGRAMME_FIELDS.map((field) => [field, programme?.[field] || null]),
    ),
  });
}
