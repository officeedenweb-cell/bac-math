import { addDataAndFileToRequest, type Endpoint, type PayloadRequest } from "payload";
import { canAccess } from "../../lib/access/compute";
import { resolveViewer } from "../../lib/access/viewer";
import { cleanProgress, review, type DeckProgress } from "../../lib/flashcards";
import { localDate } from "../../lib/weekly";
import type { FlashcardDeck, User } from "../../payload-types";
import { isStaffUser } from "../access";

/**
 * The logged-in student's flashcard progress:
 *   GET  /api/flashcards/progress          → { [deckId]: { [cardId]: { known, at } } }
 *   POST /api/flashcards/review { deck, card, known } → the card's latest answer
 * Only for decks the student may open (published, and free or within their access).
 */

const notLoggedIn = () => Response.json({ error: "Nem vagy bejelentkezve." }, { status: 401 });
const relId = (v: unknown) => Number(v && typeof v === "object" && "id" in v ? (v as { id: number }).id : v);

async function progressDocs(req: PayloadRequest) {
  return req.payload.find({
    collection: "flashcard-progress",
    where: { user: { equals: req.user!.id } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  });
}

export const flashcardEndpoints: Endpoint[] = [
  {
    path: "/flashcards/progress",
    method: "get",
    handler: async (req) => {
      if (!req.user || req.user.collection !== "users") return notLoggedIn();
      const out: Record<string, DeckProgress> = {};
      for (const d of (await progressDocs(req)).docs) out[String(relId(d.deck))] = (d.cards ?? {}) as DeckProgress;
      return Response.json(out, { headers: { "Cache-Control": "no-store" } });
    },
  },
  {
    path: "/flashcards/review",
    method: "post",
    handler: async (req) => {
      if (!req.user || req.user.collection !== "users") return notLoggedIn();
      await addDataAndFileToRequest(req);
      const body = (req.data ?? {}) as { deck?: unknown; card?: unknown; known?: unknown };
      const deckId = Number(body.deck);
      const cardId = String(body.card ?? "");
      if (!Number.isInteger(deckId) || !cardId || typeof body.known !== "boolean")
        return Response.json({ error: "Hiányos kérés." }, { status: 400 });

      const deck = (await req.payload
        .findByID({ collection: "flashcard-decks", id: deckId, depth: 0, select: { status: true, access: true, cards: true }, overrideAccess: true, req })
        .catch(() => null)) as FlashcardDeck | null;
      const cardIds = (deck?.cards ?? []).map((c) => String(c.id));
      const staff = isStaffUser(req.user);
      if (!deck || (deck.status !== "published" && !staff) || !cardIds.includes(cardId))
        return Response.json({ error: "Nincs ilyen kártya." }, { status: 404 });
      // Free decks need no access lookup; premium ones are checked like every other premium content.
      const allowed = deck.access === "free" || staff || canAccess((await resolveViewer(req.payload, req.user as User)).access, { access: deck.access });
      if (!allowed) return Response.json({ error: "Ehhez a paklihoz nincs hozzáférésed." }, { status: 403 });

      const existing = await req.payload.find({
        collection: "flashcard-progress",
        where: { and: [{ user: { equals: req.user.id } }, { deck: { equals: deckId } }] },
        limit: 1,
        depth: 0,
        overrideAccess: true,
        req,
      });
      const doc = existing.docs[0];
      const cards = cleanProgress(doc?.cards, cardIds);
      cards[cardId] = review(body.known, localDate(new Date()));
      if (doc) await req.payload.update({ collection: "flashcard-progress", id: doc.id, data: { cards }, depth: 0, select: { deck: true }, overrideAccess: true, req });
      else await req.payload.create({ collection: "flashcard-progress", data: { user: req.user.id, deck: deckId, cards }, depth: 0, select: { deck: true }, overrideAccess: true, req });
      return Response.json({ card: cardId, state: cards[cardId] });
    },
  },
];
