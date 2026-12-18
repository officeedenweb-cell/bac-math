/**
 * Delete protection: a document that other content still points to cannot be deleted
 * (the delete would silently empty those links – e.g. a test item's "Témakör" or a
 * topic's video). The admin gets one readable message listing what still uses it.
 * Students' saved results are not checked: they keep their own copy of titles.
 */
import type { CollectionBeforeDeleteHook, CollectionSlug, PayloadRequest, Where } from "payload";
import { APIError } from "payload";
import { EXAM_PARTS, partLabel } from "../../lib/content/types";
import { weekKeyOf, weekTitle } from "../../lib/weekly";

type Id = number | string;
/** One kind of usage: the names of the documents that still use `id` (empty: none). */
type Usage = { noun: string; find: (id: Id, req: PayloadRequest) => Promise<string[]> };

const SHOW = 5;

/** Documents of `collection` matching `where(id)`, named by `name`. */
export const usedBy = (
  noun: string,
  collection: CollectionSlug,
  where: (id: Id) => Where,
  name: (doc: Record<string, unknown>) => string = (d) => String(d.title ?? d.label ?? d.id),
): Usage => ({
  noun,
  find: async (id, req) => {
    const res = await req.payload.find({ collection, where: where(id), pagination: false, depth: 0, overrideAccess: true, req });
    return res.docs.map((d) => name(d as unknown as Record<string, unknown>));
  },
});

/** Test items whose `field` (topic / video) is `id`: "2. próbatétel – I. rész, 3. feladat". */
export const testItemsWith = (noun: string, field: "topic" | "video"): Usage => ({
  noun,
  find: async (id, req) => {
    const res = await req.payload.find({
      collection: "tests",
      where: { or: EXAM_PARTS.map((p) => ({ [`part${p}.items.${field}`]: { equals: id } })) },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      req,
    });
    const out: string[] = [];
    for (const t of res.docs as unknown as Record<string, unknown>[]) {
      for (const p of EXAM_PARTS) {
        const items = ((t[`part${p}`] as { items?: Record<string, unknown>[] } | undefined)?.items ?? []) as Record<string, unknown>[];
        items.forEach((it, i) => {
          const v = it[field];
          const ref = v && typeof v === "object" && "id" in v ? (v as { id: Id }).id : v;
          if (String(ref) !== String(id)) return;
          const label = String(it.label ?? "").trim() || String(i + 1);
          out.push(`${t.title} – ${partLabel(p)}, ${label}${/[.)]$/.test(label) ? "" : "."} feladat`);
        });
      }
    }
    return out;
  },
});

/** Weekly practice of this week or later (past weeks may keep an emptied link: they are history). */
export const upcomingWeeklyPractice: Usage = {
  noun: "heti gyakorló (e heti vagy későbbi)",
  find: async (id, req) => {
    const res = await req.payload.find({
      collection: "weekly-practice",
      where: { and: [{ practiceSet: { equals: id } }, { week: { greater_than_equal: weekKeyOf(new Date()) } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      req,
    });
    return res.docs.map((d) => weekTitle(String(d.week)));
  },
};

/** A beforeDelete hook refusing the delete while anything in `usages` still uses the document. */
export function deleteGuard(what: string, fix: string, usages: Usage[]): CollectionBeforeDeleteHook {
  return async ({ id, req, collection }) => {
    const found = await Promise.all(usages.map(async (u) => ({ noun: u.noun, names: await u.find(id, req) })));
    const lines = found
      .filter((f) => f.names.length)
      .map(({ noun, names }) => {
        const shown = names.slice(0, SHOW).map((n) => `„${n}”`).join(", ");
        const more = names.length > SHOW ? ` és még ${names.length - SHOW}` : "";
        return `${names.length} ${noun}: ${shown}${more}`;
      });
    if (!lines.length) return;
    const doc = (await req.payload.findByID({ collection: collection.slug as CollectionSlug, id, depth: 0, overrideAccess: true, req, disableErrors: true })) as
      | Record<string, unknown>
      | null;
    const title = doc?.[collection.admin?.useAsTitle ?? "id"] ?? doc?.filename;
    throw new APIError(`${what}${title ? ` („${String(title).trim()}”)` : ""} nem törölhető, mert még használatban van – ${lines.join("; ")}. ${fix}`, 409, null, true);
  };
}
