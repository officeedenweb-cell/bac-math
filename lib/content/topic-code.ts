/**
 * Topic codes are short identifiers that count up in steps of 0.1, starting at 1.0:
 * 1.0 … 1.9 → 2.0 → 2.1 … 9.9 → 10.0 … (one digit after the dot).
 * They do not mean a position on the exam.
 */

export const TOPIC_CODE_RE = /^\d{1,3}\.\d$/;
export const TOPIC_CODE_HINT = "Formátum: szám, pont, egy számjegy – pl. 1.5 vagy 2.0";

/** "1.5." / " 1.5 " → "1.5" (what people type). */
export const normalizeTopicCode = (code: string) => code.replace(/\s/g, "").replace(/\.$/, "");

export const isTopicCode = (code: string) => TOPIC_CODE_RE.test(normalizeTopicCode(code));

/** "2.0" → 20, "10.1" → 101: the order of the codes. */
export function topicCodeValue(code: string): number {
  const c = normalizeTopicCode(code);
  if (!TOPIC_CODE_RE.test(c)) return Number.POSITIVE_INFINITY;
  const [whole, tenth] = c.split(".");
  return Number(whole) * 10 + Number(tenth);
}

export const compareTopicCodes = (a: string, b: string) => topicCodeValue(a) - topicCodeValue(b);

/** The code after the highest existing one (1.9 → 2.0); "1.0" when there are none. */
export function nextTopicCode(existing: string[]): string {
  const values = existing.map(topicCodeValue).filter(Number.isFinite);
  const next = values.length ? Math.max(...values) + 1 : 10;
  return `${Math.floor(next / 10)}.${next % 10}`;
}

/** Name comparison that ignores case, extra spaces and stray punctuation (accents count). */
export const topicNameKey = (name: string) =>
  name
    .toLocaleLowerCase("hu")
    .replace(/[„”"'.:;,]/g, "")
    .replace(/\s+/g, " ")
    .trim();
