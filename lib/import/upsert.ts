/**
 * Writes content into Payload with "upsert" semantics, shared by the seed
 * script and the docx importer:
 *   - topic          key: code
 *   - quiz           key: topic + title
 *   - practice set   key: topic + title
 *   - test part      key: number + part (I/II/III); other parts are untouched
 * Same key → the existing document's content is replaced (fix a typo, upload again);
 * different title → a new set appears next to the old one on the topic page.
 *
 * Settings made in the admin panel survive a re-upload: the access level
 * (free/premium) is only set when a document is created, and solution videos
 * attached to test items and the teacher's own notes are kept (matched by item number).
 */
import type { Payload } from "payload";
import type { Access, ExamPart, MCQuestion, PracticeItem, RichText } from "../content/types";

export type UpsertResult = { id: number | string; created: boolean };
type Slug = "topics" | "quizzes" | "practice-sets" | "tests";

async function upsert(
  payload: Payload,
  collection: Slug,
  where: Record<string, { equals: unknown }>,
  data: Record<string, unknown>,
  /** Only applied when the document is created (e.g. the default access level). */
  onCreate: Record<string, unknown> = {},
): Promise<UpsertResult> {
  const existing = await payload.find({ collection, where, limit: 1, depth: 0, pagination: false, overrideAccess: true });
  const doc = existing.docs[0];
  if (doc) {
    // `data` is shaped per collection by the callers below; the union of slugs is too wide for Payload's generics.
    await payload.update({ collection, id: doc.id, data: data as never, overrideAccess: true });
    return { id: doc.id, created: false };
  }
  const created = await payload.create({ collection, data: { ...onCreate, ...data } as never, overrideAccess: true, draft: false });
  return { id: created.id, created: true };
}

export async function topicIdByCode(payload: Payload, code: string): Promise<number | string | null> {
  const res = await payload.find({ collection: "topics", where: { code: { equals: code } }, limit: 1, depth: 0, overrideAccess: true });
  return res.docs[0]?.id ?? null;
}

export function upsertTopic(payload: Payload, t: { code: string; title: string; slug?: string; access?: Access }) {
  return upsert(payload, "topics", { code: { equals: t.code } }, { code: t.code, title: t.title, slug: t.slug }, { access: t.access ?? "free" });
}

export function upsertQuiz(
  payload: Payload,
  q: { topicId: number | string; title: string; access?: Access; questions: Omit<MCQuestion, "id">[] },
) {
  return upsert(
    payload,
    "quizzes",
    { topic: { equals: q.topicId }, title: { equals: q.title } },
    {
      title: q.title,
      topic: q.topicId,
      questions: q.questions.map((x) => ({
        prompt: x.prompt,
        correct: x.correct,
        wrong1: x.distractors[0] ?? "",
        wrong2: x.distractors[1] ?? "",
        wrong3: x.distractors[2] ?? "",
        solution: x.solution ?? null,
        hint: x.hint ?? null,
      })),
    },
    { access: q.access ?? "free" },
  );
}

export function upsertPracticeSet(
  payload: Payload,
  p: { topicId: number | string; title: string; access?: Access; intro?: RichText; items: Omit<PracticeItem, "id">[] },
) {
  return upsert(
    payload,
    "practice-sets",
    { topic: { equals: p.topicId }, title: { equals: p.title } },
    {
      title: p.title,
      topic: p.topicId,
      // Only replaced when given: a docx without a "Képlet" keeps the formula set in the admin.
      ...(p.intro ? { intro: p.intro } : {}),
      items: p.items.map((x) => ({ prompt: x.prompt, hint: x.hint ?? null, answer: x.answer ?? null, solution: x.solution ?? null })),
    },
    { access: p.access ?? "free" },
  );
}

export interface TestItemInput {
  /** Shown as the item's number ("3", "2. a)"); defaults to its position. */
  label?: string;
  topicId: number | string;
  /** Shared text of sub-items a), b), c) (parts II–III), on the first one. */
  intro?: RichText;
  prompt: RichText;
  /** The teacher's note to the student. */
  hint?: RichText;
  /** "choice": multiple choice (answers[0] is the right option, `distractors` the wrong ones); "proof": a derivation; else typed. */
  kind?: "choice" | "proof";
  answers: RichText[];
  distractors?: RichText[];
  solution?: RichText;
}

/**
 * Writes ONE part (I, II or III) of a mock test; the other parts are left as they are.
 * Creates the test if it does not exist yet. Solution videos attached in the
 * admin panel are kept, matched by the item's label.
 */
export async function upsertTestPart(
  payload: Payload,
  t: { number: number; title?: string; access?: Access; part: ExamPart; items: TestItemInput[] },
): Promise<UpsertResult> {
  const key = `part${t.part}` as const;
  const existing = (
    await payload.find({ collection: "tests", where: { number: { equals: t.number } }, limit: 1, depth: 0, overrideAccess: true })
  ).docs[0];
  const oldItems = (existing?.[key]?.items ?? []) as { label?: string | null; video?: unknown; note?: string | null }[];
  const videoByLabel = new Map(oldItems.filter((it) => it.video).map((it) => [String(it.label ?? ""), it.video]));
  const noteByLabel = new Map(oldItems.filter((it) => it.note?.trim()).map((it) => [String(it.label ?? ""), it.note]));
  const items = t.items.map((x, i) => {
    const label = x.label?.trim() || String(i + 1);
    return {
      label,
      topic: x.topicId,
      intro: x.intro ?? null,
      prompt: x.prompt,
      hint: x.hint ?? null,
      kind: x.kind ?? "answer",
      // Multiple choice keeps its right option in "correct"; typed answers are one accepted form per line.
      answers: x.kind === "choice" ? null : x.answers.join("\n"),
      correct: x.kind === "choice" ? (x.answers[0] ?? "") : null,
      wrong1: x.distractors?.[0] ?? null,
      wrong2: x.distractors?.[1] ?? null,
      wrong3: x.distractors?.[2] ?? null,
      solution: x.solution ?? null,
      ...(videoByLabel.has(label) ? { video: videoByLabel.get(label) } : {}),
      ...(noteByLabel.has(label) ? { note: noteByLabel.get(label) } : {}),
    };
  });

  if (existing) {
    await payload.update({
      collection: "tests",
      id: existing.id,
      data: { ...(t.title ? { title: t.title } : {}), [key]: { items } } as never,
      overrideAccess: true,
    });
    return { id: existing.id, created: false };
  }
  const created = await payload.create({
    collection: "tests",
    data: { number: t.number, title: t.title || `${t.number}. próbatétel`, access: t.access ?? "free", [key]: { items } } as never,
    overrideAccess: true,
    draft: false,
  });
  return { id: created.id, created: true };
}
