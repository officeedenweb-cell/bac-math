/**
 * Képletkártyák. One round = every card of the deck once, in mixed order; the student
 * says "Tudtam" or "Még gyakorlom". Per card only the latest answer is kept, so the
 * next round starts with the cards not known last time, then the new ones, then the rest.
 * Pure functions, shared by the browser and the server.
 */

export interface CardResult {
  /** The latest answer: "Tudtam" (true) or "Még gyakorlom" (false). */
  known: boolean;
  /** "YYYY-MM-DD" of that answer. */
  at: string;
}
export type DeckProgress = Record<string, CardResult>;

export const review = (known: boolean, today: string): CardResult => ({ known, at: today });

const shuffled = <T>(list: T[]) =>
  list
    .map((x) => ({ x, k: Math.random() }))
    .sort((a, b) => a.k - b.k)
    .map((p) => p.x);

/** The round's order: not known last time first, then never seen, then known (least recently first). */
export function roundOrder<T extends { id: string }>(cards: T[], progress: DeckProgress): T[] {
  const notKnown = cards.filter((c) => progress[c.id] && !progress[c.id].known);
  const unseen = cards.filter((c) => !progress[c.id]);
  const known = cards.filter((c) => progress[c.id]?.known).sort((a, b) => progress[a.id].at.localeCompare(progress[b.id].at));
  return [...shuffled(notKnown), ...shuffled(unseen), ...known];
}

/** "Legutóbb 4 / 6": how many cards the student knew at their latest answer. */
export function deckStats(cardIds: string[], progress: DeckProgress) {
  return {
    total: cardIds.length,
    known: cardIds.filter((id) => progress[id]?.known).length,
    seen: cardIds.filter((id) => !!progress[id]).length,
  };
}

/** Sanitises a stored progress object (unknown cards and malformed entries dropped). */
export function cleanProgress(raw: unknown, cardIds: string[]): DeckProgress {
  const out: DeckProgress = {};
  if (!raw || typeof raw !== "object") return out;
  for (const id of cardIds) {
    const s = (raw as Record<string, unknown>)[id] as Partial<CardResult> | undefined;
    if (s && typeof s.known === "boolean" && typeof s.at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.at)) out[id] = { known: s.known, at: s.at };
  }
  return out;
}
