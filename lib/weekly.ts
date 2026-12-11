/**
 * Heti gyakorló: weeks run Monday–Sunday in Romanian time. A week is identified by
 * its Monday as "YYYY-MM-DD" (the "week key"). Pure functions, shared by the site,
 * the admin and the daily job.
 */

const TZ = "Europe/Bucharest";
const DAY = 24 * 60 * 60 * 1000;

/** The calendar date in Romania, "YYYY-MM-DD". */
export const localDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

/** 0 = Monday … 6 = Sunday, in Romania. */
export function localWeekday(d: Date): number {
  const [y, m, day] = localDate(d).split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, day)).getUTCDay() + 6) % 7;
}

/** Days added to a "YYYY-MM-DD" date. */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * DAY).toISOString().slice(0, 10);
}

/** The Monday of the week a moment falls in (Romanian time). */
export const weekKeyOf = (d: Date) => addDays(localDate(d), -localWeekday(d));

const MONTHS = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];

/** "december 14–20." / "december 28. – január 3." */
export function weekLabel(key: string): string {
  const end = addDays(key, 6);
  const [, m1, d1] = key.split("-").map(Number);
  const [, m2, d2] = end.split("-").map(Number);
  return m1 === m2 ? `${MONTHS[m1 - 1]} ${d1}–${d2}.` : `${MONTHS[m1 - 1]} ${d1}. – ${MONTHS[m2 - 1]} ${d2}.`;
}

/** "2026. december 14–20." (with the year, for the admin list). */
export const weekTitle = (key: string) => `${key.slice(0, 4)}. ${weekLabel(key)}`;

/**
 * The automatic choice when the teacher set nothing: any of the practice sets,
 * preferably one not used in the recent weeks. Deterministic per week (everyone sees
 * the same, and recomputing gives the same answer).
 */
export function autoPick(key: string, eligible: string[], recent: string[]): string | null {
  if (!eligible.length) return null;
  const fresh = eligible.filter((id) => !recent.includes(id));
  const pool = [...(fresh.length ? fresh : eligible)].sort();
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return pool[(h >>> 0) % pool.length];
}

/** How many past weeks the automatic choice avoids repeating. */
export const AVOID_RECENT_WEEKS = 8;
