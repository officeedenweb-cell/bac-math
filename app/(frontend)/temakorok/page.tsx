import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { Suspense } from "react";
import { getPracticeSetsForTopic, getQuizzesForTopic, getTopicGroups, getTopics } from "@/lib/data";
import { TopicBrowser, type BrowserTopic } from "@/components/topic/TopicBrowser";
import { IconTile } from "@/components/Icon";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Témakörök" };

export default async function TopicsPage() {
  const [topics, groups, texts] = await Promise.all([getTopics(), getTopicGroups(), getSiteTexts()]);
  const h = texts.pages.topics;
  const list: BrowserTopic[] = await Promise.all(
    topics.map(async (t) => {
      const quizzes = await getQuizzesForTopic(t.id);
      return {
        id: t.id,
        title: t.title,
        number: t.number,
        groupId: t.groupId,
        hasVideo: !!t.videoUrl,
        practiceCount: (await getPracticeSetsForTopic(t.id)).reduce((n, p) => n + p.items.length, 0),
        quizLabel: quizzes.length === 1 ? `${quizzes[0].questions.length} kérdéses kvíz` : quizzes.length > 1 ? `${quizzes.length} kvíz` : null,
        premium: t.access === "premium",
      };
    }),
  );
  return (
    <>
      <PageHeader eyebrow={h.eyebrow} title={h.title} lead={h.lead} />
      <Container>
        <Link
          href="/gyakorlas"
          className="card mb-6 flex flex-col gap-3 border-teal-100 bg-teal-50/50 p-5 transition hover:border-teal-500 sm:flex-row sm:items-center"
        >
          <IconTile name="shuffle" onTint />
          <span className="flex-1">
            <span className="block font-display text-lg font-semibold text-navy-800">Vegyes gyakorlás</span>
            <span className="block text-sm text-muted">
              Véletlen kvízkérdések vagy gyakorló feladatok – az összes vagy a kiválasztott témakörökből, annyi, amennyit kérsz.
            </span>
          </span>
          <span className="btn-primary w-fit">Indítom</span>
        </Link>
        {/* The filters live in the URL (read on the client), so the list renders inside Suspense. */}
        <Suspense>
          <TopicBrowser groups={groups} topics={list} />
        </Suspense>
      </Container>
    </>
  );
}
