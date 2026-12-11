/**
 * Képletkártya-paklik for the website (cached; saving in the admin refreshes them).
 * Drafts are included with `status: "draft"` – pages show them to staff only.
 * Server-only.
 */
import config from "@payload-config";
import { cacheLife, cacheTag } from "next/cache";
import { getPayload } from "payload";
import type { Access } from "../content/types";
import { CONTENT_TAG } from "../../payload/hooks/revalidate";

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  note?: string;
}

export interface FlashcardDeckData {
  id: string;
  slug: string;
  title: string;
  description?: string;
  category: { title: string; order: number } | null;
  access: Access;
  status: "draft" | "published";
  cards: Flashcard[];
}

export async function getFlashcardDecks(): Promise<FlashcardDeckData[]> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("max");
  const payload = await getPayload({ config });
  const r = await payload.find({ collection: "flashcard-decks", pagination: false, depth: 1, overrideAccess: true, sort: ["order", "title"] });
  return r.docs.map((d) => {
    const cat = d.category && typeof d.category === "object" ? d.category : null;
    return {
      id: String(d.id),
      slug: d.slug || String(d.id),
      title: d.title,
      ...(d.description?.trim() ? { description: d.description.trim() } : {}),
      category: cat ? { title: cat.title, order: cat.order ?? 999 } : null,
      access: d.access,
      status: d.status,
      cards: (d.cards ?? []).map((c, i) => ({
        id: String(c.id ?? i),
        front: c.front,
        back: c.back,
        ...(c.note?.trim() ? { note: c.note.trim() } : {}),
      })),
    };
  });
}

export const getFlashcardDeck = async (slug: string) => (await getFlashcardDecks()).find((d) => d.slug === slug) ?? null;
