import { topicPlace } from "@/lib/content/types";
import type { Metadata } from "next";
import { Protected } from "@/components/auth/Protected";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { MixedPractice, type MixedTopic } from "@/components/practice/MixedPractice";
import { canAccess, strictest } from "@/lib/access/compute";
import { getCurrentViewer } from "@/lib/access/server";
import { getAllQuizzes, getPracticeSetsForTopic, getTopics, quizHrefForTopic } from "@/lib/data";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Vegyes gyakorlás" };

export default async function MixedPracticePage() {
  const h = (await getSiteTexts()).pages.practice;
  return (
    <>
      <PageHeader eyebrow={h.eyebrow} title={h.title} lead={h.lead} />
      <Container className="max-w-4xl">
        <Protected need={{ access: "free" }}>
          <Pool />
        </Protected>
      </Container>
    </>
  );
}

/**
 * Builds the question pool on the server. Only content this student may open
 * is sent to the browser; locked topics are listed by name and count only.
 */
async function Pool() {
  const viewer = await getCurrentViewer();
  const [topics, quizzes] = await Promise.all([getTopics(), getAllQuizzes()]);

  const pool: MixedTopic[] = await Promise.all(
    topics.map(async (t) => {
      const tag = t.title;
      const topicQuizzes = quizzes.filter((q) => q.topicId === t.id);
      const sets = await getPracticeSetsForTopic(t.id);
      const open = (access: "free" | "premium") => canAccess(viewer?.access ?? null, { access: strictest(access, t.access), topicId: t.id });
      const openQuizzes = topicQuizzes.filter((q) => open(q.access));
      const openSets = sets.filter((s) => open(s.access));
      return {
        id: t.id,
        place: topicPlace(t),
        title: t.title,
        tag,
        quizHref: await quizHrefForTopic(t.id),
        questions: openQuizzes.flatMap((q) => q.questions),
        practice: openSets.flatMap((s) => s.items),
        lockedQuestions: topicQuizzes.filter((q) => !open(q.access)).reduce((n, q) => n + q.questions.length, 0),
        lockedPractice: sets.filter((s) => !open(s.access)).reduce((n, s) => n + s.items.length, 0),
      };
    }),
  );

  return <MixedPractice topics={pool} />;
}
