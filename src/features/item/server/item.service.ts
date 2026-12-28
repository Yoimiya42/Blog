import { contentTypes, type ContentType } from "@/config/content-types";
import { parseTagNames } from "@/features/tag";

import { isInOrder, parsePartialDate } from "../partial-date";
import {
  ITEM_CITY_MAX_LENGTH,
  ITEM_CREATOR_MAX_LENGTH,
  ITEM_RECOMMENDATION_MAX_LENGTH,
  ITEM_STATUSES,
  ITEM_TITLE_MAX_LENGTH,
  ITEMS_PER_PAGE,
  ItemAccessDeniedError,
  ORIGINAL_LANGUAGES,
  type Item,
  type ItemDetails,
  type ItemExperience,
  type ItemField,
  type ItemFieldErrors,
  type ItemInput,
  type ItemMutationResult,
  type ItemStatus,
  type OriginalLanguage,
} from "../schema";
import type { ItemRepository } from "./item.repository";

/** The session of the caller, or nothing when the request is anonymous. */
export type ItemActor = { user: { role?: unknown } } | null | undefined;

export interface ItemPage {
  items: Item[];
  /** The title filter as applied; blank for none. */
  query: string;
  page: number;
  totalPages: number;
  total: number;
}

const ID_LENGTH = 12;
const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
/** The first films. A later category may need earlier years. */
const YEAR_MIN = 1870;
/** Announced works may be on the wishlist. */
const YEARS_AHEAD = 10;

/** 12 characters from `[a-z0-9]` (ADR-0048). */
export function newItemId(): string {
  // Bytes from the last, partial run of the alphabet would favour its start.
  const limit = 256 - (256 % ID_ALPHABET.length);
  let id = "";
  while (id.length < ID_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(ID_LENGTH))) {
      if (byte < limit && id.length < ID_LENGTH) {
        id += ID_ALPHABET[byte % ID_ALPHABET.length];
      }
    }
  }

  return id;
}

interface ItemServiceDependencies {
  items: ItemRepository;
  /** The auth module owns the owner rule; the service only applies it. */
  isOwner: (actor: ItemActor) => boolean;
  now?: () => Date;
  newId?: () => string;
  newExperienceId?: () => string;
}

/** One line of text: a pasted title may hold line breaks. */
function toLine(raw: string): string {
  return raw.replace(/\s+/gu, " ").trim();
}

type Parsed =
  | {
      ok: true;
      details: ItemDetails;
      experience: Omit<ItemExperience, "id"> | null;
    }
  | { ok: false; fieldErrors: ItemFieldErrors };

function parse(input: ItemInput, now: Date): Parsed {
  const fieldErrors: ItemFieldErrors = {};

  function readText(field: ItemField, max: number, text: string): string {
    if ([...text].length > max) fieldErrors[field] = `Max ${max} characters`;
    return text;
  }

  function readDate(field: "startedOn" | "finishedOn"): string | null {
    const raw = input[field].trim();
    if (raw === "") return null;
    const date = parsePartialDate(raw);
    if (date === null) {
      fieldErrors[field] = "No such date. Use 2025, 2025-10, or 2025-10-03.";
    }
    return date;
  }

  if (!Object.hasOwn(contentTypes, input.type)) {
    fieldErrors.type = "Pick a type";
  }
  if (!(ITEM_STATUSES as readonly string[]).includes(input.status)) {
    fieldErrors.status = "Pick a status";
  }

  const title = readText("title", ITEM_TITLE_MAX_LENGTH, toLine(input.title));
  if (title === "") fieldErrors.title = "Enter a title";

  const originalTitle = readText(
    "originalTitle",
    ITEM_TITLE_MAX_LENGTH,
    toLine(input.originalTitle),
  );
  // The public page marks an original title with its language (ADR-0047).
  if (
    originalTitle !== "" &&
    !Object.hasOwn(ORIGINAL_LANGUAGES, input.originalLanguage)
  ) {
    fieldErrors.originalLanguage = "Pick the language of the original title";
  }

  const creator = readText(
    "creator",
    ITEM_CREATOR_MAX_LENGTH,
    toLine(input.creator),
  );

  const rawYear = input.year.trim();
  const year = rawYear === "" ? null : Number(rawYear);
  const lastYear = now.getUTCFullYear() + YEARS_AHEAD;
  if (
    year !== null &&
    (!/^\d{4}$/.test(rawYear) || year < YEAR_MIN || year > lastYear)
  ) {
    fieldErrors.year = `Enter a year from ${YEAR_MIN} to ${lastYear}`;
  }

  const rawScore = input.score.trim();
  if (rawScore !== "" && !/^([1-9]|10)$/.test(rawScore)) {
    fieldErrors.score = "Pick a score from 1 to 10, or none";
  }

  const recommendation = readText(
    "recommendation",
    ITEM_RECOMMENDATION_MAX_LENGTH,
    input.recommendation.replace(/\r\n?/g, "\n").trim(),
  );

  const tags = parseTagNames(input.tags);
  if (!tags.ok) fieldErrors.tags = tags.message;

  const startedOn = readDate("startedOn");
  const finishedOn = readDate("finishedOn");
  if (startedOn && finishedOn && !isInOrder(startedOn, finishedOn)) {
    fieldErrors.finishedOn = "The finish is before the start";
  }
  const city = readText("city", ITEM_CITY_MAX_LENGTH, toLine(input.city));

  if (!tags.ok || Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    details: {
      type: input.type as ContentType,
      title,
      originalTitle: originalTitle || null,
      originalLanguage:
        originalTitle === ""
          ? null
          : (input.originalLanguage as OriginalLanguage),
      creator: creator || null,
      year,
      status: input.status as ItemStatus,
      score: rawScore === "" ? null : Number(rawScore),
      recommendation,
      tags: tags.names,
    },
    experience:
      startedOn || finishedOn || city
        ? { startedOn, finishedOn, city: city || null }
        : null,
  };
}

export function createItemService({
  items,
  isOwner,
  now = () => new Date(),
  newId = newItemId,
  newExperienceId = () => crypto.randomUUID(),
}: ItemServiceDependencies) {
  /**
   * Checked in every owner method, not only at the route: a service call from
   * a new entry point must not skip authorisation.
   */
  function assertOwner(actor: ItemActor): void {
    if (!isOwner(actor)) throw new ItemAccessDeniedError();
  }

  return {
    /**
     * Newest change first. A page past the end shows the last one, because a
     * delete can empty the page the owner is on. Null for a malformed number.
     */
    async listForOwner(
      actor: ItemActor,
      requestedPage: number,
      rawQuery = "",
    ): Promise<ItemPage | null> {
      assertOwner(actor);
      if (!Number.isInteger(requestedPage) || requestedPage < 1) return null;

      const query = toLine(rawQuery).slice(0, ITEM_TITLE_MAX_LENGTH);
      const total = await items.count(query);
      const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
      const page = Math.min(requestedPage, totalPages);

      return {
        items: await items.list(
          query,
          ITEMS_PER_PAGE,
          (page - 1) * ITEMS_PER_PAGE,
        ),
        query,
        page,
        totalPages,
        total,
      };
    },

    async get(actor: ItemActor, id: string): Promise<Item | null> {
      assertOwner(actor);
      return items.findById(id);
    },

    async listTags(actor: ItemActor): Promise<string[]> {
      assertOwner(actor);
      return items.listTags();
    },

    async create(
      actor: ItemActor,
      input: ItemInput,
    ): Promise<ItemMutationResult> {
      assertOwner(actor);
      const parsed = parse(input, now());
      if (!parsed.ok) return { ...parsed, reason: "invalid" };

      const item = await items.insert(
        newId(),
        parsed.details,
        parsed.experience && { id: newExperienceId(), ...parsed.experience },
        now(),
      );
      return { ok: true, item };
    },

    /** Every edit is conditional on the version the owner last read. */
    async update(
      actor: ItemActor,
      id: string,
      input: ItemInput,
      ifUpdatedAt: Date,
    ): Promise<ItemMutationResult> {
      assertOwner(actor);
      const parsed = parse(input, now());
      if (!parsed.ok) return { ...parsed, reason: "invalid" };

      const current = await items.findById(id);
      if (!current) return { ok: false, reason: "not_found" };

      const experienceId = current.experience?.id ?? null;
      const item = await items.update(
        id,
        {
          details: parsed.details,
          experience: parsed.experience && {
            id: experienceId ?? newExperienceId(),
            ...parsed.experience,
          },
          removeExperienceId: parsed.experience ? null : experienceId,
        },
        now(),
        ifUpdatedAt,
      );
      if (item) return { ok: true, item };

      return {
        ok: false,
        reason: (await items.findById(id)) ? "conflict" : "not_found",
      };
    },

    /** Returns false when the entry was already gone. */
    async remove(actor: ItemActor, id: string): Promise<boolean> {
      assertOwner(actor);
      return items.softDelete(id, now());
    },
  };
}

export type ItemService = ReturnType<typeof createItemService>;

export async function getItemService(): Promise<ItemService> {
  // Loaded lazily: the repository and auth modules need the Workers runtime,
  // and static imports would pull it into client consumers.
  const [{ getItemRepository }, { isOwnerSession }] = await Promise.all([
    import("./item.repository"),
    import("@/features/auth"),
  ]);

  return createItemService({
    items: await getItemRepository(),
    isOwner: isOwnerSession,
  });
}
