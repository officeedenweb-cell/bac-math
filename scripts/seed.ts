/**
 * Loads the current content (data/*.json, converted from the teacher's docx
 * files) into Payload. Safe to run again: everything is upserted.
 * Usage: pnpm seed
 */
import { getPayload } from "payload";
import config from "../payload.config";
import { topicIdByCode, upsertPracticeSet, upsertQuiz, upsertTestPart, upsertTopic } from "../lib/import/upsert";
import type { MockTest, PracticeSet, Quiz, Resource, Topic } from "../lib/content/types";
import topicsJson from "../data/topics.json";
import testsJson from "../data/tests.json";
import quizzesJson from "../data/quizzes.json";
import practiceJson from "../data/practice.json";
import resourcesJson from "../data/resources.json";

const topics = topicsJson as Topic[];
const codeOf = (legacyTopicId: string) => topics.find((t) => t.id === legacyTopicId)!.code;

async function main() {
  const payload = await getPayload({ config });
  const log = (what: string, r: { created: boolean }) => console.log(`  ${r.created ? "+ új" : "~ frissítve"}  ${what}`);

  console.log("Témakörök");
  for (const t of topics) log(`${t.code} ${t.title}`, await upsertTopic(payload, { code: t.code, title: t.title, slug: t.id, access: t.access }));

  const topicId = async (legacyTopicId: string) => {
    const id = await topicIdByCode(payload, codeOf(legacyTopicId));
    if (id === null) throw new Error(`Hiányzó témakör: ${codeOf(legacyTopicId)}`);
    return id;
  };

  console.log("Kvízek");
  for (const q of quizzesJson as Quiz[]) {
    log(q.title, await upsertQuiz(payload, { topicId: await topicId(q.topicId), title: q.title, access: q.access, questions: q.questions }));
  }

  console.log("Gyakorló feladatsorok");
  for (const p of practiceJson as PracticeSet[]) {
    log(p.title, await upsertPracticeSet(payload, { topicId: await topicId(p.topicId), title: p.title, access: p.access, intro: p.intro, items: p.items }));
  }

  console.log("Próbatételek");
  for (const t of testsJson as MockTest[]) {
    for (const { part, items } of t.parts) {
      if (!items.length) continue;
      const withTopics = [];
      for (const it of items) withTopics.push({ ...it, topicId: await topicId(it.topicId) });
      log(`${t.title} – ${part}. rész`, await upsertTestPart(payload, { number: t.number, title: t.title, access: t.access, part, items: withTopics }));
    }
  }

  console.log("Segédanyagok (PDF nélkül – a fájlt az adminban kell feltölteni)");
  for (const r of resourcesJson as Resource[]) {
    const existing = await payload.find({ collection: "resources", where: { title: { equals: r.title } }, limit: 1, overrideAccess: true });
    if (!existing.docs[0]) {
      await payload.create({ collection: "resources", data: { title: r.title, kind: r.kind, year: r.year, access: r.access }, overrideAccess: true });
      console.log(`  + új  ${r.title}`);
    }
  }

  console.log("\nKész.");
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
