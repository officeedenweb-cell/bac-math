import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Protected } from "@/components/auth/Protected";
import { strictest } from "@/lib/access/compute";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { QuizPlayer } from "@/components/quiz/QuizPlayer";
import { getAllQuizzes, getQuiz, getTopic } from "@/lib/data";

type Params = PageProps<"/temakorok/[id]/kviz/[kviz]">["params"];

export async function generateStaticParams() {
  return (await getAllQuizzes()).map((q) => ({ id: q.topicId, kviz: q.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id, kviz } = await params;
  return { title: `Kvíz – ${(await getQuiz(id, kviz))?.title ?? (await getTopic(id))?.title ?? ""}` };
}

export default function QuizPage({ params }: PageProps<"/temakorok/[id]/kviz/[kviz]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QuizContent params={params} />
    </Suspense>
  );
}

async function QuizContent({ params }: { params: Params }) {
  const { id, kviz } = await params;
  const topic = await getTopic(id);
  const quiz = topic ? await getQuiz(topic.id, kviz) : null;
  if (!topic || !quiz) notFound();
  const topicHref = `/temakorok/${topic.id}`;

  return (
    <>
      <PageHeader back={{ href: topicHref, label: topic.title }} eyebrow="Ellenőrző kvíz" title={quiz.title} />
      <Container className="max-w-3xl">
        <Protected need={{ access: strictest(quiz.access, topic.access), topicId: topic.id }}>
          <QuizPlayer quiz={quiz} topicHref={topicHref} />
        </Protected>
      </Container>
    </>
  );
}

function PageSkeleton() {
  return (
    <div className="mx-auto max-w-4xl animate-pulse space-y-4 px-4 py-10 sm:px-6" aria-label="Betöltés…">
      <div className="h-8 w-2/3 rounded-lg bg-navy-50" />
      <div className="h-40 rounded-2xl bg-navy-50" />
    </div>
  );
}
