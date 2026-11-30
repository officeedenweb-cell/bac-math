/**
 * Saving a finished attempt: the server grades it again from the database (the
 * browser's own score is never trusted) and stores one "results" document with
 * every item. Used by the /api/attempts/… endpoints.
 */
import type { Payload } from "payload";
import { checkAnswer } from "../answers/check";
import { quizQuestionId, testItemId } from "../content/ids";
import { EXAM_PARTS, partLabel } from "../content/types";

const MAX_ITEMS = 200;
const MAX_ANSWER = 300;
/** A written derivation ("Igazold, hogy…") may be long. */
const MAX_PROOF = 6000;
const MIXED_QUIZ_ID = "vegyes-kviz";

export interface TestAttempt {
  testNumber: number;
  mode: "whole" | "part";
  answers: { id: string; answer: string }[];
  startedAt?: string;
}

export interface QuizAttempt {
  /** A quiz's id, or "vegyes-kviz" for the mixed practice (questions from several quizzes). */
  quizId: string;
  answers: { id: string; chosen: string | null }[];
  startedAt?: string;
}

export class AttemptError extends Error {}

const clip = (s: unknown, max = MAX_ANSWER) => String(s ?? "").slice(0, max);
/** A relationship value (id or populated doc) as a numeric id. */
const relId = (v: unknown) => Number(v && typeof v === "object" && "id" in v ? (v as { id: number | string }).id : v);

function timing(startedAt: string | undefined) {
  const start = startedAt ? new Date(startedAt) : null;
  const valid = start && !Number.isNaN(start.getTime()) && start.getTime() <= Date.now();
  return {
    startedAt: valid ? start.toISOString() : undefined,
    durationSec: valid ? Math.round((Date.now() - start.getTime()) / 1000) : undefined,
  };
}

/** Pairs each item with its group's shared intro: set on "1. a)", it also applies to "1. b)", "1. c)". */
function withIntros<T extends { label?: string | null; intro?: string | null }>(items: T[]) {
  let intro = "";
  let group = "";
  return items.map((it) => {
    const g = /^\s*(\d+)\./.exec(it.label ?? "")?.[1] ?? "";
    if (it.intro?.trim()) intro = it.intro.trim();
    else if (g !== group) intro = "";
    group = g;
    return { it, intro };
  });
}

const percent = (score: number, total: number) => (total ? Math.round((score / total) * 100) : 0);

export async function recordTestAttempt(payload: Payload, userId: number | string, a: TestAttempt) {
  if (!Array.isArray(a.answers) || !a.answers.length || a.answers.length > MAX_ITEMS) throw new AttemptError("Hibás kérés.");
  const test = (
    await payload.find({ collection: "tests", where: { number: { equals: Number(a.testNumber) } }, limit: 1, depth: 0, overrideAccess: true })
  ).docs[0];
  if (!test) throw new AttemptError("Nincs ilyen próbatétel.");

  const byId = new Map(
    EXAM_PARTS.flatMap((part) =>
      withIntros(test[`part${part}`]?.items ?? []).map(({ it, intro }, i) => [
        testItemId(test.number, part, it.id, i),
        {
          part,
          label: it.label?.trim() || String(i + 1),
          topic: relId(it.topic),
          // b), c) are stored with their group's shared text, so the result is readable on its own.
          prompt: intro ? `${intro}\n\n${String(it.prompt ?? "")}` : String(it.prompt ?? ""),
          accepted:
            it.kind === "choice" ? [String(it.correct ?? "").trim()] : String(it.answers ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
          choice: it.kind === "choice",
          proof: it.kind === "proof",
          solution: String(it.solution ?? ""),
        },
      ] as const),
    ),
  );
  const seen = new Set<string>();
  const items = a.answers.flatMap(({ id, answer }) => {
    const item = byId.get(String(id));
    if (!item || seen.has(String(id))) return []; // unknown (content changed meanwhile) or duplicate
    seen.add(String(id));
    // A chosen option may be long (a matrix in LaTeX).
    const given = clip(answer, item.proof || item.choice ? MAX_PROOF : MAX_ANSWER).trim();
    return [
      {
        itemId: String(id),
        part: item.part,
        label: item.label,
        topic: item.topic,
        // The task and its accepted answers as they were when the student answered (they may change later).
        prompt: item.prompt,
        // For a proof the "expected" answer is the teacher's solution; it counts once the student has assessed it.
        expected: item.proof ? item.solution : item.accepted.join("\n"),
        given,
        // Multiple choice: the chosen option must be the right one, exactly.
        correct: item.proof ? false : item.choice ? given === item.accepted[0] : checkAnswer(given, item.accepted),
        proof: item.proof,
      },
    ];
  });
  if (!items.length) throw new AttemptError("A feladatok azóta megváltoztak – töltsd újra az oldalt.");

  const parts = [...new Set(items.map((i) => i.part))].sort();
  const score = items.filter((i) => i.correct).length;
  const whole = a.mode === "whole";
  return payload.create({
    collection: "results",
    overrideAccess: true,
    data: {
      title: whole ? `${test.title} – teljes tétel` : `${test.title} – ${parts.map(partLabel).join(", ")}`,
      user: Number(userId),
      kind: "test",
      test: test.id,
      mode: whole ? "whole" : "part",
      score,
      total: items.length,
      percent: percent(score, items.length),
      ...timing(a.startedAt),
      items,
    },
  });
}

export async function recordQuizAttempt(payload: Payload, userId: number | string, a: QuizAttempt) {
  if (!Array.isArray(a.answers) || !a.answers.length || a.answers.length > MAX_ITEMS) throw new AttemptError("Hibás kérés.");
  const mixed = a.quizId === MIXED_QUIZ_ID;
  const ids = a.answers.map((x) => String(x.id));
  const quizzes = mixed
    ? (await payload.find({ collection: "quizzes", where: { "questions.id": { in: ids } }, pagination: false, depth: 0, overrideAccess: true })).docs
    : (await payload.find({ collection: "quizzes", where: { id: { equals: a.quizId } }, limit: 1, depth: 0, overrideAccess: true })).docs;
  if (!quizzes.length) throw new AttemptError("Nincs ilyen kvíz.");

  const byId = new Map(
    quizzes.flatMap((q) =>
      (q.questions ?? []).map((x, i) => [quizQuestionId(q.id, x.id, i), { correct: x.correct, prompt: String(x.prompt ?? ""), topic: relId(q.topic) }] as const),
    ),
  );
  const seen = new Set<string>();
  const items = a.answers.flatMap(({ id, chosen }, k) => {
    const q = byId.get(String(id));
    if (!q || seen.has(String(id))) return [];
    seen.add(String(id));
    const given = chosen == null ? "" : clip(chosen);
    return [{ itemId: String(id), label: String(k + 1), topic: q.topic, prompt: q.prompt, expected: q.correct, given, correct: given !== "" && given === q.correct }];
  });
  if (!items.length) throw new AttemptError("A kérdések azóta megváltoztak – töltsd újra az oldalt.");

  let title = `Kvíz: ${quizzes[0].title}`;
  if (mixed) {
    const topicIds = [...new Set(items.map((i) => i.topic))];
    const topics = await payload.find({ collection: "topics", where: { id: { in: topicIds } }, pagination: false, depth: 0, sort: "sortKey", overrideAccess: true });
    title = `Vegyes kvíz (${topics.docs.map((t) => t.code).join(", ")})`;
  }
  const score = items.filter((i) => i.correct).length;
  return payload.create({
    collection: "results",
    overrideAccess: true,
    data: {
      title,
      user: Number(userId),
      kind: mixed ? "mixed" : "quiz",
      ...(mixed ? {} : { quiz: quizzes[0].id }),
      score,
      total: items.length,
      percent: percent(score, items.length),
      ...timing(a.startedAt),
      items,
    },
  });
}

/** Recomputes score and percent from the items (after an assessment changed). */
const totals = (items: { correct?: boolean | null }[]) => {
  const score = items.filter((i) => i.correct).length;
  return { score, total: items.length, percent: percent(score, items.length) };
};

/**
 * The student's own assessment of a proof ("Sikerült" / "Nem sikerült") after comparing it with
 * the solution. Applies to their latest attempt of that test that contains the item; a teacher's
 * decision is never overwritten by the student.
 */
export async function recordSelfAssessment(payload: Payload, userId: number | string, a: { testNumber: number; itemId: string; ok: boolean }) {
  const test = (
    await payload.find({ collection: "tests", where: { number: { equals: Number(a.testNumber) } }, limit: 1, depth: 0, overrideAccess: true })
  ).docs[0];
  if (!test) throw new AttemptError("Nincs ilyen próbatétel.");
  const doc = (
    await payload.find({
      collection: "results",
      where: { and: [{ user: { equals: userId } }, { test: { equals: test.id } }, { "items.itemId": { equals: String(a.itemId) } }] },
      sort: "-createdAt",
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
  ).docs[0];
  if (!doc) throw new AttemptError("Ehhez a feladathoz nincs mentett kitöltés.");
  const items = (doc.items ?? []).map((it) =>
    it.itemId === String(a.itemId) && it.proof && !String(it.assessment ?? "").startsWith("teacher")
      ? { ...it, correct: !!a.ok, assessment: a.ok ? ("self-ok" as const) : ("self-bad" as const) }
      : it,
  );
  return payload.update({ collection: "results", id: doc.id, data: { items, ...totals(items) }, overrideAccess: true });
}

/** The teacher accepts or rejects a proof in the admin (overrules the student's own assessment). */
export async function recordTeacherAssessment(payload: Payload, a: { resultId: number | string; rowId: string; ok: boolean }) {
  const doc = await payload.findByID({ collection: "results", id: a.resultId, depth: 0, overrideAccess: true });
  const items = (doc.items ?? []).map((it) =>
    it.id === a.rowId && it.proof ? { ...it, correct: !!a.ok, assessment: a.ok ? ("teacher-ok" as const) : ("teacher-bad" as const) } : it,
  );
  return payload.update({ collection: "results", id: doc.id, data: { items, ...totals(items) }, overrideAccess: true });
}
