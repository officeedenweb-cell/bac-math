/**
 * The practice set of a week: the saved entry, else the automatic pick. Used by the
 * website (lib/data/weekly.ts) and the daily job (payload/endpoints/weekly.ts).
 * Takes the Payload instance, so it does not import the config (no import cycle).
 */
import type { Payload } from "payload";
import { addDays, autoPick, AVOID_RECENT_WEEKS } from "./weekly";

const idOf = (v: unknown) => String(v && typeof v === "object" && "id" in v ? (v as { id: number }).id : v);

/** The choice for a week: the saved entry, else a random practice set (null: there is no practice set at all). */
export async function resolveWeeklyChoice(
  payload: Payload,
  week: string,
): Promise<{ setId: string; note?: string; auto: boolean; saved: boolean } | null> {
  const saved = await payload.find({ collection: "weekly-practice", where: { week: { equals: week } }, limit: 1, depth: 0, overrideAccess: true });
  const entry = saved.docs[0];
  if (entry?.practiceSet) return { setId: idOf(entry.practiceSet), note: entry.note?.trim() || undefined, auto: !!entry.auto, saved: true };

  const [eligible, recent] = await Promise.all([
    payload.find({ collection: "practice-sets", pagination: false, depth: 0, overrideAccess: true, select: { title: true } }),
    payload.find({
      collection: "weekly-practice",
      where: { and: [{ week: { greater_than_equal: addDays(week, -7 * AVOID_RECENT_WEEKS) } }, { week: { less_than: week } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    }),
  ]);
  const setId = autoPick(
    week,
    eligible.docs.map((d) => String(d.id)),
    recent.docs.map((d) => idOf(d.practiceSet)),
  );
  return setId ? { setId, auto: true, saved: false } : null;
}

