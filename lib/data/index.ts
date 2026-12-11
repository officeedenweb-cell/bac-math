/**
 * Data access layer. Pages read content ONLY through these functions.
 * Content comes from Payload (Supabase Postgres) via the Local API, mapped to the
 * app's own types (lib/content/types). One cached snapshot holds all content;
 * saving anything in the admin panel invalidates it (tag "content"), so the
 * student site shows the change on the next request.
 *
 * Server-only.
 */
import { quizQuestionId, testItemId } from "../content/ids";
import config from "@payload-config";
import { cacheLife, cacheTag } from "next/cache";
import { getPayload } from "payload";
import { EXAM_PARTS, type MockTest, type PracticeSet, type Quiz, type Resource, type TestItem, type Topic, type TopicGroup } from "../content/types";
import type { Media, Topic as TopicDoc } from "../../payload-types";
import { CONTENT_TAG } from "../../payload/hooks/revalidate";

interface Snapshot {
  groups: TopicGroup[];
  topics: Topic[];
  tests: MockTest[];
  quizzes: Quiz[];
  practice: PracticeSet[];
  resources: Resource[];
}

/** A populated list item (formula category, exam profile/session). */
const listItem = (v: unknown) => {
  if (!v || typeof v !== "object" || !("title" in v)) return undefined;
  const o = v as { id: number; title: string; order?: number | null };
  return { id: String(o.id), title: o.title, order: o.order ?? 999 };
};

const mediaUrl = (m: number | Media | null | undefined) => (m && typeof m === "object" ? (m.url ?? undefined) : undefined);

async function snapshot(): Promise<Snapshot> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("max");

  const payload = await getPayload({ config });
  const all = { pagination: false, overrideAccess: true } as const;
  const [groupDocs, topicDocs, testDocs, quizDocs, practiceDocs, resourceDocs] = await Promise.all([
    payload.find({ collection: "topic-groups", ...all, depth: 0, joins: false, sort: ["part", "order"] }),
    // depth 1 for the video's URL; the join lists (quizzes, practice sets) are not needed here.
    payload.find({ collection: "topics", ...all, depth: 1, joins: false, sort: "sortKey" }),
    payload.find({ collection: "tests", ...all, depth: 1, sort: "number" }),
    payload.find({ collection: "quizzes", ...all, depth: 0, sort: "createdAt" }),
    payload.find({ collection: "practice-sets", ...all, depth: 0, sort: "createdAt" }),
    payload.find({ collection: "resources", ...all, depth: 1 }),
  ]);

  // Relationship id -> URL slug of the topic (the student site uses slugs in URLs).
  const slugById = new Map<number, string>(topicDocs.docs.map((t) => [t.id, t.slug || String(t.id)]));
  const topicSlug = (t: number | TopicDoc) => slugById.get(typeof t === "object" ? t.id : t) ?? "";

  // Groups by part and order; topics by group, then their own order (or code) – numbered 1…n per group.
  const groups: TopicGroup[] = groupDocs.docs.map((g) => ({ id: g.slug || String(g.id), title: g.title, part: Number(g.part) as TopicGroup["part"] }));
  const groupById = new Map(groupDocs.docs.map((g, k) => [g.id, { ...groups[k], rank: k }]));
  const groupOf = (t: TopicDoc) => groupById.get(Number(typeof t.group === "object" ? t.group?.id : t.group));
  const sorted = [...topicDocs.docs].sort(
    (a, b) =>
      (groupOf(a)?.rank ?? Infinity) - (groupOf(b)?.rank ?? Infinity) ||
      (a.order ?? Infinity) - (b.order ?? Infinity) ||
      (a.sortKey ?? 0) - (b.sortKey ?? 0),
  );
  const counter = new Map<string, number>();
  const topics: Topic[] = sorted.map((t) => {
    const g = groupOf(t);
    const key = g?.id ?? "";
    counter.set(key, (counter.get(key) ?? 0) + 1);
    return {
      id: t.slug || String(t.id),
      code: t.code ?? "",
      ...(g ? { part: g.part, groupId: g.id, groupTitle: g.title } : {}),
      number: counter.get(key)!,
      title: t.title,
      access: t.access,
      ...(mediaUrl(t.video) ? { videoUrl: mediaUrl(t.video) } : {}),
    };
  });

  return {
    groups,
    topics,
    tests: testDocs.docs.map((t) => ({
      id: `teszt-${t.number}`,
      number: t.number,
      title: t.title,
      access: t.access,
      guestTrial: !!t.guestTrial,
      parts: EXAM_PARTS.map((part) => ({
        part,
        items: (t[`part${part}`]?.items ?? []).map(
          (it, i): TestItem => ({
            id: testItemId(t.number, part, it.id, i),
            number: i + 1,
            label: it.label?.trim() || String(i + 1),
            topicId: topicSlug(it.topic),
            ...(it.intro?.trim() ? { intro: it.intro } : {}),
            prompt: it.prompt,
            answers:
              it.kind === "choice"
                ? [String(it.correct ?? "").trim()]
                : String(it.answers ?? "")
                    .split("\n")
                    .map((a) => a.trim())
                    .filter(Boolean),
            ...(it.kind === "choice" ? { distractors: [it.wrong1, it.wrong2, it.wrong3].map((w) => String(w ?? "").trim()).filter(Boolean) } : {}),
            ...(it.solution ? { solution: it.solution } : {}),
            ...(it.hint?.trim() ? { hint: it.hint } : {}),
            ...(it.kind === "proof" || it.kind === "choice" ? { kind: it.kind } : {}),
            ...(mediaUrl(it.video) ? { videoUrl: mediaUrl(it.video) } : {}),
          }),
        ),
      })),
    })),
    quizzes: quizDocs.docs.map((q) => ({
      id: String(q.id),
      topicId: topicSlug(q.topic),
      title: q.title,
      access: q.access,
      questions: (q.questions ?? []).map((x, i) => ({
        id: quizQuestionId(q.id, x.id, i),
        prompt: x.prompt,
        correct: x.correct,
        distractors: [x.wrong1, x.wrong2, x.wrong3],
        ...(x.solution ? { solution: x.solution } : {}),
        ...(x.hint?.trim() ? { hint: x.hint } : {}),
      })),
    })),
    practice: practiceDocs.docs.map((p) => ({
      id: String(p.id),
      topicId: topicSlug(p.topic),
      title: p.title,
      access: p.access,
      ...(p.intro ? { intro: p.intro } : {}),
      items: (p.items ?? []).map((x, i) => ({
        id: x.id ?? `${p.id}-${i}`,
        prompt: x.prompt,
        ...(x.answer ? { answer: x.answer } : {}),
        ...(x.solution ? { solution: x.solution } : {}),
        ...(x.hint?.trim() ? { hint: x.hint } : {}),
      })),
    })),
    resources: resourceDocs.docs.map((r) => {
      const files = {
        subjectHu: mediaUrl(r.subjectHu),
        subjectRo: mediaUrl(r.subjectRo),
        baremRo: mediaUrl(r.baremRo),
        baremHu: mediaUrl(r.baremHu),
      };
      return {
        id: String(r.id),
        kind: r.kind,
        title: r.title,
        ...(r.year ? { year: r.year } : {}),
        fileUrl: mediaUrl(r.file) ?? "",
        ...(listItem(r.formulaCategory) ? { category: listItem(r.formulaCategory) } : {}),
        ...(listItem(r.examProfile) ? { profile: listItem(r.examProfile) } : {}),
        ...(listItem(r.examSession) ? { session: listItem(r.examSession)!.title } : {}),
        ...(r.variant ? { variant: r.variant } : {}),
        ...(r.order != null ? { order: r.order } : {}),
        files: Object.fromEntries(Object.entries(files).filter(([, v]) => v)),
        access: r.access,
      };
    }),
  };
}

export const getTopics = async () => (await snapshot()).topics;
export const getTopicGroups = async () => (await snapshot()).groups;
export const getTopic = async (id: string) => (await snapshot()).topics.find((t) => t.id === id) ?? null;

export const getTests = async () => (await snapshot()).tests;
export const getTest = async (number: number) => (await snapshot()).tests.find((t) => t.number === number) ?? null;

/**
 * A topic can collect any number of quizzes and practice sets: everything
 * uploaded with the same topic code ("Témakör: 1.5") lands on that topic's page.
 * The title (Cím) is only the display name.
 */
export const getQuizzesForTopic = async (topicId: string) => (await snapshot()).quizzes.filter((q) => q.topicId === topicId);
export const getPracticeSetsForTopic = async (topicId: string) =>
  (await snapshot()).practice.filter((p) => p.topicId === topicId);
export const getPracticeSet = async (id: string) => (await snapshot()).practice.find((p) => p.id === id) ?? null;
export const getQuiz = async (topicId: string, quizId: string) =>
  (await snapshot()).quizzes.find((q) => q.topicId === topicId && q.id === quizId) ?? null;
export const getAllQuizzes = async () => (await snapshot()).quizzes;

export const getResources = async () => (await snapshot()).resources;

/** Where "ellenőrizd magad a kvízzel" points: the quiz itself if there is one, else the topic's quiz list. */
export async function quizHrefForTopic(topicId: string): Promise<string | null> {
  const list = await getQuizzesForTopic(topicId);
  if (list.length === 0) return null;
  return list.length === 1 ? `/temakorok/${topicId}/kviz/${list[0].id}` : `/temakorok/${topicId}#kvizek`;
}

/** Small serialisable topic summary for client components. */
export type TopicRef = Pick<Topic, "id" | "code" | "title" | "groupTitle"> & { quizHref: string | null; hasVideo: boolean };
export async function topicRefs(): Promise<Record<string, TopicRef>> {
  const topics = await getTopics();
  const entries = await Promise.all(
    topics.map(async (t) => [t.id, { id: t.id, code: t.code, title: t.title, groupTitle: t.groupTitle, quizHref: await quizHrefForTopic(t.id), hasVideo: !!t.videoUrl }] as const),
  );
  return Object.fromEntries(entries);
}

/** Data for the header dropdown menus: the tests, and the topic groups per part (with how many topics each has). */
export interface NavData {
  tests: { number: number; title: string }[];
  groups: { id: string; title: string; part: 1 | 2 | 3; count: number }[];
}
export async function getNavData(): Promise<NavData> {
  const { tests, topics, groups } = await snapshot();
  return {
    tests: tests.map((t) => ({ number: t.number, title: t.title })),
    groups: groups.map((g) => ({ ...g, count: topics.filter((t) => t.groupId === g.id).length })),
  };
}
