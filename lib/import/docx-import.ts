/**
 * Docx upload for the admin panel: analyse (preview, no writes) and commit.
 * Uses the same template parser as `pnpm check:template` and the same upsert
 * rules as the seed script.
 */
import type { Payload } from "payload";
import { readDocx } from "../docx/read-docx";
import { parseTemplate, type ImportIssue, type ImportResult } from "../docx/template";
import { partLabel } from "../content/types";
import { upsertPracticeSet, upsertQuiz, upsertTestPart, upsertTopic } from "./upsert";

export type ImportCollection = "quizzes" | "practice-sets" | "tests";

export interface ImportPlan {
  result: ImportResult;
  /** What saving will do: create a new document or replace an existing one's content. */
  action: "create" | "update" | null;
  /** Human-readable description of the action (shown in the preview). */
  actionText?: string;
  /** Human-readable name of the target, e.g. "1.1 – Számtani haladvány". */
  topicLabel?: string;
  collection?: ImportCollection;
  existingId?: number | string;
}

const hasErrors = (issues: ImportIssue[]) => issues.some((i) => i.level === "error");

async function topicsByCode(payload: Payload) {
  const res = await payload.find({ collection: "topics", pagination: false, depth: 0, overrideAccess: true });
  return new Map(res.docs.map((t) => [t.code, t]));
}

export async function analyzeDocx(payload: Payload, bytes: Uint8Array): Promise<ImportPlan> {
  const topics = await topicsByCode(payload);
  let result: ImportResult;
  try {
    result = parseTemplate(readDocx(bytes), { knownTopics: [...topics.values()].map((t) => ({ code: t.code ?? "", title: t.title })) });
  } catch (err) {
    return {
      action: null,
      result: {
        kind: null,
        title: "",
        issues: [{ level: "error", message: `A fájl nem olvasható Word dokumentumként (.docx). ${err instanceof Error ? err.message : ""}`.trim() }],
      },
    };
  }

  if (result.kind === "kviz" || result.kind === "gyakorlo") {
    const collection: ImportCollection = result.kind === "kviz" ? "quizzes" : "practice-sets";
    const what = result.kind === "kviz" ? "a kvíz" : "a feladatsor";
    if (result.newTopic) {
      const { code, title } = result.newTopic;
      return {
        result,
        collection,
        topicLabel: `${code} – ${title} (új témakör)`,
        action: "create",
        actionText: `Új témakör jön létre: ${code} – ${title}, és ${what} ebbe kerül`,
      };
    }
    const topic = topics.get(result.topicCode);
    if (!topic) return { result, action: null, collection };
    const existing = await payload.find({
      collection,
      where: { topic: { equals: topic.id }, title: { equals: result.title } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    return {
      result,
      collection,
      topicLabel: `${topic.code} – ${topic.title}`,
      action: existing.docs[0] ? "update" : "create",
      existingId: existing.docs[0]?.id,
    };
  }

  if (result.kind === "teszt") {
    const existing = (
      await payload.find({ collection: "tests", where: { number: { equals: result.testNumber } }, limit: 1, depth: 0, overrideAccess: true })
    ).docs[0];
    const part = partLabel(result.part);
    if (!existing) {
      return { result, collection: "tests", action: "create", actionText: `Új próbatétel jön létre (${result.testNumber}.), benne a(z) ${part}` };
    }
    const hasPart = (existing[`part${result.part}`]?.items?.length ?? 0) > 0;
    return {
      result,
      collection: "tests",
      existingId: existing.id,
      action: "update",
      actionText: hasPart
        ? `A(z) „${existing.title}” ${part}ének tartalma lecserélődik – a többi rész nem változik`
        : `A(z) „${existing.title}” új része kerül fel: ${part} – a többi rész nem változik`,
    };
  }

  return { result, action: null };
}

export interface CommitResult {
  collection: ImportCollection;
  id: number | string;
  created: boolean;
  /** Where the saved content can be seen on the student site. */
  siteHref: string;
  /** Test uploads: the test's number and the part, for the "attach videos" next step. */
  testNumber?: number;
  part?: number;
}

export async function commitDocx(
  payload: Payload,
  bytes: Uint8Array,
): Promise<CommitResult> {
  const plan = await analyzeDocx(payload, bytes);
  const { result } = plan;
  if (hasErrors(result.issues) || !result.kind) throw new Error("A dokumentum hibás, ezért nem importálható. Javítsd a hibákat, és töltsd fel újra.");
  // A new topic (named in the docx, not found) is created first, with the code shown in the preview.
  if ((result.kind === "kviz" || result.kind === "gyakorlo") && result.newTopic) {
    await upsertTopic(payload, { code: result.newTopic.code, title: result.newTopic.title });
  }
  const topics = await topicsByCode(payload);

  if (result.kind === "kviz") {
    const topic = topics.get(result.topicCode)!;
    const r = await upsertQuiz(payload, { topicId: topic.id, title: result.title, questions: result.questions });
    return { collection: "quizzes", ...r, siteHref: `/temakorok/${topic.slug}/kviz/${r.id}` };
  }
  if (result.kind === "gyakorlo") {
    const topic = topics.get(result.topicCode)!;
    const r = await upsertPracticeSet(payload, {
      topicId: topic.id,
      title: result.title,
      intro: result.intro,
      items: result.items,
    });
    return { collection: "practice-sets", ...r, siteHref: `/temakorok/${topic.slug}#gyakorlo` };
  }
  const r = await upsertTestPart(payload, {
    number: result.testNumber,
    title: result.title,
    part: result.part,
    items: result.items.map((it) => ({
      label: it.label,
      topicId: topics.get(it.topicCode)!.id,
      intro: it.intro,
      prompt: it.prompt,
      hint: it.hint,
      kind: it.kind,
      distractors: it.distractors,
      answers: it.answers,
      solution: it.solution,
    })),
  });
  return {
    collection: "tests",
    ...r,
    siteHref: `/probatetelek/${result.testNumber}/${result.part}`,
    testNumber: result.testNumber,
    part: result.part,
  };
}
