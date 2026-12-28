import {
  categoryOf,
  contentTypes,
  lifeCategories,
  type ContentType,
} from "@/config/content-types";
import { parseTagNames } from "@/features/tag";
import {
  WORK_SOURCES,
  type Work,
  type WorkLookup,
  type WorkSource,
} from "@/lib/metadata";

import {
  toFill,
  type CoverChange,
  type ItemFill,
  type WorkChange,
} from "../fill";
import { FACT_SHAPES, FACTS_BY_TYPE } from "../facts";
import { isInOrder, parsePartialDate } from "../partial-date";
import {
  ITEM_CITY_MAX_LENGTH,
  ITEM_CREATOR_MAX_LENGTH,
  ITEM_EXPERIENCES_MAX,
  ITEM_HOURS_MAX,
  ITEM_PACES,
  ITEM_RECOMMENDATION_MAX_LENGTH,
  ITEM_STATUSES,
  ITEM_TITLE_MAX_LENGTH,
  ITEMS_PER_PAGE,
  ItemAccessDeniedError,
  BLANK_FACTS,
  FACT_MAX_LENGTH,
  ORIGINAL_LANGUAGES,
  type ExperienceErrorKey,
  type ExperienceInput,
  type Item,
  type ItemDetails,
  type ItemExperience,
  type ItemField,
  type ItemFieldErrors,
  type ItemInput,
  type ItemMutationResult,
  type ItemStatus,
  type ItemWork,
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

/** What picking a search result leads to. */
export type PickResult =
  | { ok: true; work: ItemWork; fill: ItemFill }
  | Extract<ItemMutationResult, { reason: "listed" | "work_failed" }>;

const ID_LENGTH = 12;
const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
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

/** Covers as the media module keeps them (ADR-0048). */
export interface ItemCoverStore {
  /** Downloads a cover from its source and stores it. Returns its id. */
  fetch(actor: ItemActor, url: string, title: string): Promise<string>;
  /** False for a deleted cover and for any other image. */
  isLive(id: string): Promise<boolean>;
  remove(actor: ItemActor, id: string): Promise<void>;
}

/** A life list entry that shows an image (ADR-0025). */
export interface ItemMediaReference {
  id: string;
  title: string;
  href: string;
}

interface ItemServiceDependencies {
  items: ItemRepository;
  /** The auth module owns the owner rule; the service only applies it. */
  isOwner: (actor: ItemActor) => boolean;
  lookUpWork: (source: WorkSource, id: string) => Promise<WorkLookup>;
  covers: ItemCoverStore;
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
      /** Ids are as submitted: blank or unknown until `toExperiences`. */
      experiences: ItemExperience[];
    }
  | { ok: false; fieldErrors: ItemFieldErrors };

function parse(input: ItemInput, now: Date): Parsed {
  const fieldErrors: ItemFieldErrors = {};

  function readText(
    key: ItemField | ExperienceErrorKey,
    max: number,
    text: string,
  ): string {
    if ([...text].length > max) fieldErrors[key] = `Max ${max} characters`;
    return text;
  }

  function readDate(key: ExperienceErrorKey, raw: string): string | null {
    if (raw.trim() === "") return null;
    const date = parsePartialDate(raw);
    if (date === null) {
      fieldErrors[key] = "No such date. Use 2025, 2025-10, or 2025-10-03.";
    }
    return date;
  }

  function readExperience(raw: ExperienceInput, index: number): ItemExperience {
    const startedOn = readDate(`experiences.${index}.startedOn`, raw.startedOn);
    const finishedOn = readDate(
      `experiences.${index}.finishedOn`,
      raw.finishedOn,
    );
    if (startedOn && finishedOn && !isInOrder(startedOn, finishedOn)) {
      fieldErrors[`experiences.${index}.finishedOn`] =
        "The finish is before the start";
    }
    const city = readText(
      `experiences.${index}.city`,
      ITEM_CITY_MAX_LENGTH,
      toLine(raw.city),
    );
    return { id: raw.id, startedOn, finishedOn, city: city || null };
  }

  if (!Object.hasOwn(contentTypes, input.type)) {
    fieldErrors.type = "Pick a type";
  }
  if (!(ITEM_STATUSES as readonly string[]).includes(input.status)) {
    fieldErrors.status = "Pick a status";
  }

  const isGame = input.type === "GAME";
  const pace =
    isGame && input.pace !== ""
      ? ITEM_PACES.find((known) => known === input.pace)
      : null;
  if (pace === undefined) fieldErrors.pace = "Pick a state";
  // A game without an end cannot be given up halfway: the owner leaves it.
  if (pace && input.status === "DROPPED") fieldErrors.status = "Pick a state";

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
  const firstYear = Object.hasOwn(contentTypes, input.type)
    ? lifeCategories[categoryOf(input.type as ContentType)].firstYear
    : 0;
  if (
    year !== null &&
    (!/^\d{4}$/.test(rawYear) || year < firstYear || year > lastYear)
  ) {
    fieldErrors.year = `Enter a year from ${firstYear} to ${lastYear}`;
  }

  const rawScore = input.score.trim();
  if (rawScore !== "" && !/^([1-9]|10)$/.test(rawScore)) {
    fieldErrors.score = "Pick a score from 1 to 10, or none";
  }

  // Left over from another type, the hours say nothing about this work.
  const rawHours = isGame ? input.hours.trim() : "";
  const hours = rawHours === "" ? null : Number(rawHours);
  if (hours !== null && (!/^\d{1,5}$/.test(rawHours) || hours === 0)) {
    fieldErrors.hours = `Enter whole hours, up to ${ITEM_HOURS_MAX}`;
  }

  const facts = { ...BLANK_FACTS };
  const wanted = Object.hasOwn(FACTS_BY_TYPE, input.type)
    ? FACTS_BY_TYPE[input.type as ContentType]
    : [];
  for (const field of wanted) {
    facts[field] = readText(field, FACT_MAX_LENGTH, toLine(input[field]));
    const shape = FACT_SHAPES[field];
    if (facts[field] !== "" && shape && !shape.pattern.test(facts[field])) {
      fieldErrors[field] = shape.message;
    }
  }

  const recommendation = readText(
    "recommendation",
    ITEM_RECOMMENDATION_MAX_LENGTH,
    input.recommendation.replace(/\r\n?/g, "\n").trim(),
  );

  const tags = parseTagNames(input.tags);
  if (!tags.ok) fieldErrors.tags = tags.message;

  if (input.experiences.length > ITEM_EXPERIENCES_MAX) {
    fieldErrors.experiences = `Max ${ITEM_EXPERIENCES_MAX}`;
  }
  const experiences = input.experiences.map(readExperience);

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
      pace: pace ?? null,
      score: rawScore === "" ? null : Number(rawScore),
      hours,
      facts,
      recommendation,
      tags: tags.names,
    },
    experiences,
  };
}

function toItemWork({ source, id, url }: Work): ItemWork {
  return { source, externalId: id, url };
}

export function createItemService({
  items,
  isOwner,
  lookUpWork,
  covers,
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

  /**
   * Asks the source for a work and checks that no entry but `itemId` holds it.
   * The list is read first: a known work needs no request.
   */
  async function confirmWork(
    source: WorkSource,
    id: string,
    itemId: string | null,
  ): Promise<{ ok: true; work: Work } | Exclude<PickResult, { ok: true }>> {
    async function findOther(externalId: string) {
      const other = await items.findIdByWork(source, externalId);
      return other === itemId ? null : other;
    }

    let other = await findOther(id);
    if (other) return { ok: false, reason: "listed", itemId: other };

    const found = await lookUpWork(source, id);
    if (!found.ok) {
      return {
        ok: false,
        reason: "work_failed",
        source,
        failure: found.reason,
      };
    }

    // The source answers with another id when it has merged two works.
    if (found.work.id !== id) other = await findOther(found.work.id);
    return other
      ? { ok: false, reason: "listed", itemId: other }
      : { ok: true, work: found.work };
  }

  /**
   * Reads the form, then settles its work. A filled field that the owner left
   * alone takes the source's value again, not the one the browser sent.
   */
  async function prepare(
    input: ItemInput,
    change: WorkChange,
    itemId: string | null,
  ): Promise<
    | (Extract<Parsed, { ok: true }> & {
        work?: ItemWork | null;
        /** The source's answer, when a work was picked. */
        picked?: Work;
      })
    | Exclude<ItemMutationResult, { ok: true }>
  > {
    const parsed = parse(input, now());
    if (!parsed.ok) return { ...parsed, reason: "invalid" };
    if (change.kind === "keep") return parsed;
    if (change.kind === "remove") return { ...parsed, work: null };

    const confirmed = await confirmWork(change.source, change.id, itemId);
    if (!confirmed.ok) return confirmed;

    const fill = toFill(confirmed.work);
    const refilled = parse(
      {
        ...input,
        ...Object.fromEntries(
          change.filled.map((field) => [field, fill[field] ?? input[field]]),
        ),
      },
      now(),
    );
    return refilled.ok
      ? {
          ...refilled,
          work: toItemWork(confirmed.work),
          picked: confirmed.work,
        }
      : { ...refilled, reason: "invalid" };
  }

  /**
   * Runs a write that may link a work. Another tab can save the same work
   * after `confirmWork` looked; the unique index then refuses this write.
   */
  async function writeWork<T>(
    work: ItemWork | null | undefined,
    itemId: string | null,
    write: () => Promise<T>,
  ): Promise<
    { ok: true; written: T } | Extract<ItemMutationResult, { reason: "listed" }>
  > {
    try {
      return { ok: true, written: await write() };
    } catch (error) {
      const other =
        work && (await items.findIdByWork(work.source, work.externalId));
      if (!other || other === itemId) throw error;
      return { ok: false, reason: "listed", itemId: other };
    }
  }

  /**
   * A viewing keeps its id only when the entry has it. Any other id comes from
   * the browser and could name a viewing of another entry.
   */
  function toExperiences(
    submitted: ItemExperience[],
    stored: ItemExperience[],
  ): ItemExperience[] {
    const known = new Set(stored.map(({ id }) => id));

    return submitted.map((experience) => ({
      ...experience,
      // Deleting makes a repeated id new as well.
      id: known.delete(experience.id) ? experience.id : newExperienceId(),
    }));
  }

  /** An unused cover stays in the library, where the owner can delete it. */
  async function discardCover(actor: ItemActor, id: string): Promise<void> {
    try {
      await covers.remove(actor, id);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "item.cover_orphan",
          mediaId: id,
          error: String(error),
        }),
      );
    }
  }

  async function fetchCover(
    actor: ItemActor,
    item: Item,
    picked: Work | undefined,
  ): Promise<string> {
    let work = picked;
    if (!work && item.work) {
      const found = await lookUpWork(item.work.source, item.work.externalId);
      if (found.ok) work = found.work;
    }
    if (!work?.coverUrl) throw new Error("the source gave no cover");

    return covers.fetch(actor, work.coverUrl, item.title);
  }

  /** The cover to change to: null for none, undefined for no change. */
  async function chooseCover(
    actor: ItemActor,
    item: Item,
    picked: Work | undefined,
    change: CoverChange,
  ): Promise<string | null | undefined> {
    switch (change.kind) {
      case "remove":
        return null;
      case "upload": {
        // The id comes from the browser: only a cover that nothing uses.
        const { mediaId } = change;
        const isFree =
          (await covers.isLive(mediaId)) &&
          (await items.listByCover(mediaId)).length === 0;
        if (!isFree) throw new Error("the uploaded cover cannot be used");
        return mediaId;
      }
      case "keep":
        // Like every other field, a cover is filled only when it is missing.
        if (!picked || !WORK_SOURCES[picked.source].hasCovers) {
          return undefined;
        }
        if (item.coverId && (await covers.isLive(item.coverId))) {
          return undefined;
        }
    }
    return fetchCover(actor, item, picked);
  }

  /**
   * Runs after the entry is stored, so a cover never costs the owner a save
   * (ADR-0046). Reports a failure instead of throwing.
   */
  async function settleCover(
    actor: ItemActor,
    item: Item,
    picked: Work | undefined,
    change: CoverChange,
  ): Promise<Extract<ItemMutationResult, { ok: true }>> {
    try {
      const coverId = await chooseCover(actor, item, picked, change);
      if (coverId === undefined || coverId === item.coverId) {
        return { ok: true, item, coverFailed: false };
      }
      if (!(await items.setCover(item, coverId))) {
        // Deleted or changed in the meantime.
        if (coverId) await discardCover(actor, coverId);
        return { ok: true, item, coverFailed: true };
      }
      if (item.coverId) await discardCover(actor, item.coverId);
      return { ok: true, item: { ...item, coverId }, coverFailed: false };
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "item.cover_failed",
          itemId: item.id,
          error: String(error),
        }),
      );
      return { ok: true, item, coverFailed: true };
    }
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

    /** `itemId` names the entry being edited, which may hold the work. */
    async pickWork(
      actor: ItemActor,
      source: WorkSource,
      id: string,
      itemId: string | null,
    ): Promise<PickResult> {
      assertOwner(actor);
      const confirmed = await confirmWork(source, id, itemId);

      return confirmed.ok
        ? {
            ok: true,
            work: toItemWork(confirmed.work),
            fill: toFill(confirmed.work),
          }
        : confirmed;
    },

    async create(
      actor: ItemActor,
      input: ItemInput,
      workChange: WorkChange = { kind: "keep" },
      coverChange: CoverChange = { kind: "keep" },
    ): Promise<ItemMutationResult> {
      assertOwner(actor);
      const parsed = await prepare(input, workChange, null);
      if (!parsed.ok) return parsed;

      const result = await writeWork(parsed.work, null, () =>
        items.insert(
          newId(),
          parsed.details,
          toExperiences(parsed.experiences, []),
          parsed.work ?? null,
          now(),
        ),
      );
      return result.ok
        ? settleCover(actor, result.written, parsed.picked, coverChange)
        : result;
    },

    /** Every edit is conditional on the version the owner last read. */
    async update(
      actor: ItemActor,
      id: string,
      input: ItemInput,
      ifUpdatedAt: Date,
      workChange: WorkChange = { kind: "keep" },
      coverChange: CoverChange = { kind: "keep" },
    ): Promise<ItemMutationResult> {
      assertOwner(actor);
      const parsed = await prepare(input, workChange, id);
      if (!parsed.ok) return parsed;

      const current = await items.findById(id);
      if (!current) return { ok: false, reason: "not_found" };

      const result = await writeWork(parsed.work, id, () =>
        items.update(
          id,
          {
            details: parsed.details,
            experiences: toExperiences(parsed.experiences, current.experiences),
            work: parsed.work,
          },
          now(),
          ifUpdatedAt,
        ),
      );
      if (!result.ok) return result;
      if (result.written) {
        return settleCover(actor, result.written, parsed.picked, coverChange);
      }

      return {
        ok: false,
        reason: (await items.findById(id)) ? "conflict" : "not_found",
      };
    },

    /**
     * Adds a viewing without the form (FR-LIFE-14). `rawDate` is today where
     * the owner is, which the server cannot know.
     */
    async addViewing(
      actor: ItemActor,
      id: string,
      rawDate: string,
    ): Promise<"added" | "refused" | "not_found"> {
      assertOwner(actor);
      const date = parsePartialDate(rawDate);
      // A whole day only: the form takes the vaguer dates.
      if (date?.length !== 10) return "refused";
      const added = await items.addFinished(
        id,
        newExperienceId(),
        newExperienceId(),
        date,
        now(),
      );
      if (added) return "added";

      return (await items.findById(id)) ? "refused" : "not_found";
    },

    /** Returns false when the entry was already gone. */
    async remove(actor: ItemActor, id: string): Promise<boolean> {
      assertOwner(actor);
      const item = await items.findById(id);
      if (!item || !(await items.softDelete(id, now()))) return false;

      if (item.coverId) await discardCover(actor, item.coverId);
      return true;
    },

    /** No owner check: the media service checks the owner before it asks. */
    async findReferencingMedia(mediaId: string): Promise<ItemMediaReference[]> {
      return (await items.listByCover(mediaId)).map((item) => ({
        ...item,
        href: `/admin/life/${item.id}`,
      }));
    },
  };
}

export type ItemService = ReturnType<typeof createItemService>;

export async function getItemService(): Promise<ItemService> {
  // Loaded lazily: the repository and auth modules need the Workers runtime,
  // and static imports would pull it into client consumers.
  const [
    { getItemRepository },
    { isOwnerSession },
    { downloadCover, lookUpWork },
    { getMediaService },
  ] = await Promise.all([
    import("./item.repository"),
    import("@/features/auth"),
    import("@/lib/metadata"),
    import("@/features/media"),
  ]);
  const media = await getMediaService();

  return createItemService({
    items: await getItemRepository(),
    isOwner: isOwnerSession,
    lookUpWork: (source, id) => lookUpWork(source, id),
    covers: {
      async fetch(actor, url, title) {
        const bytes = await downloadCover(url);
        return (await media.upload(actor, bytes, title, "COVER")).id;
      },
      isLive: (id) => media.isLiveCover(id),
      async remove(actor, id) {
        // The entry has already let go of it.
        await media.remove(actor, id, { confirmReferenced: true });
      },
    },
  });
}
