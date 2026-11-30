import { topicPlace } from "@/lib/content/types";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { QuizLastResult } from "@/components/quiz/QuizLastResult";
import { strictest } from "@/lib/access/compute";
import { getAllQuizzes, getTopics } from "@/lib/data";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Ellenőrző kvízek" };

/**
 * Every topic's quiz on one page (reachable from the menu), for revision. Starting a
 * quiz opens the usual quiz page (with its own access check); the topic page with the
 * video and practice is one click away.
 */
export default async function QuizzesPage() {
  const [topics, quizzes, texts] = await Promise.all([getTopics(), getAllQuizzes(), getSiteTexts()]);
  const h = texts.pages.quizzes;
  const rows = topics.map((t) => ({ topic: t, quizzes: quizzes.filter((q) => q.topicId === t.id) })).filter((r) => r.quizzes.length > 0);

  return (
    <>
      <PageHeader eyebrow={h.eyebrow} title={h.title} lead={h.lead} />
      <Container>
        {rows.length === 0 ? (
          <p className="text-muted">Még nincs feltöltött kvíz.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rows.flatMap(({ topic, quizzes: list }) =>
              list.map((q) => (
                <li key={q.id} className="card flex flex-col p-5">
                  <div className="flex items-center gap-2">
                    {topic.part && <span className="text-xs font-semibold text-teal-700">{topicPlace(topic)}</span>}
                    {strictest(q.access, topic.access) === "premium" && (
                      <span className="rounded-full bg-gold-100 px-2.5 py-1 text-xs font-semibold text-gold-600">Teljes csomag</span>
                    )}
                  </div>
                  <h2 className="mt-3 font-display text-lg font-semibold text-navy-800">{list.length > 1 ? q.title : topic.title}</h2>
                  <p className="mt-1 text-sm text-muted">{q.questions.length} kérdés</p>
                  <p className="mt-3">
                    <QuizLastResult quizId={q.id} />
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4">
                    <Link href={`/temakorok/${topic.id}/kviz/${q.id}`} className="btn-primary px-4 py-2 text-sm">
                      <Icon name="check" size={16} /> Kvíz indítása
                    </Link>
                    <Link href={`/temakorok/${topic.id}`} className="text-sm font-semibold text-teal-700 hover:underline">
                      A témakör tananyaga →
                    </Link>
                  </div>
                </li>
              )),
            )}
          </ul>
        )}
      </Container>
    </>
  );
}
