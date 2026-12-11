/**
 * Loads the first Képletkártya decks (scripts/data/flashcard-decks.ts) as DRAFTS,
 * for the teacher to review and publish. A deck whose title already exists is
 * skipped, so running it again never overwrites the teacher's edits.
 *
 *   pnpm seed:flashcards
 */
import { getPayload } from "payload";
import config from "../payload.config";
import { DECKS } from "./data/flashcard-decks";

const payload = await getPayload({ config });
const cats = await payload.find({ collection: "formula-categories", pagination: false, depth: 0, overrideAccess: true });
const catId = new Map(cats.docs.map((c) => [c.title.trim(), c.id]));

let created = 0;
for (const d of DECKS) {
  const exists = await payload.count({ collection: "flashcard-decks", where: { title: { equals: d.title } }, overrideAccess: true });
  if (exists.totalDocs) {
    console.log(`– már létezik, kihagyva: ${d.title}`);
    continue;
  }
  await payload.create({
    collection: "flashcard-decks",
    data: {
      title: d.title,
      ...(d.description ? { description: d.description } : {}),
      category: catId.get(d.category) ?? null,
      order: d.order,
      status: "draft",
      access: "premium",
      cards: d.cards,
    },
    overrideAccess: true,
  });
  created++;
  console.log(`✓ ${d.title} (${d.cards.length} kártya)${catId.has(d.category) ? "" : " – a kategória nem található: " + d.category}`);
}
console.log(`Kész: ${created} új pakli (vázlatként).`);
process.exit(0);
