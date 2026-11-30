import { topicPlace } from "@/lib/content/types";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Protected } from "@/components/auth/Protected";
import { strictest } from "@/lib/access/compute";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { MathText } from "@/components/MathText";
import { PracticeList } from "@/components/topic/PracticeList";
import { getPracticeSetsForTopic, getQuizzesForTopic, getTopic, getTopics, quizHrefForTopic } from "@/lib/data";
import { Icon } from "@/components/Icon";

export async function generateStaticParams() {
  return (await getTopics()).map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: PageProps<"/temakorok/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: (await getTopic(id))?.title ?? "Témakör" };
}

export default function TopicPage({ params }: PageProps<"/temakorok/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TopicContent params={params} />
    </Suspense>
  );
}

async function TopicContent({ params }: { params: PageProps<"/temakorok/[id]">["params"] }) {
  const { id } = await params;
  const topic = await getTopic(id);
  if (!topic) notFound();
  // Everything uploaded with this topic code shows up here, whatever its title.
  const [practiceSets, quizzes, quizHref] = await Promise.all([
    getPracticeSetsForTopic(topic.id),
    getQuizzesForTopic(topic.id),
    quizHrefForTopic(topic.id),
  ]);
  const formulas = practiceSets.map((p) => p.intro).filter((x): x is string => !!x);

  return (
    <>
      <PageHeader
        back={{ href: "/temakorok", label: "Témakörök" }}
        eyebrow={topicPlace(topic) || "Témakör"}
        title={topic.title}
      >
        <nav className="mt-5 flex flex-wrap gap-2 text-sm" aria-label="A témakör részei">
          <a href="#video" className="btn-secondary px-3 py-1.5 text-sm"><Icon name="video" size={16} /> Videó</a>
          <a href="#gyakorlo" className="btn-secondary px-3 py-1.5 text-sm"><Icon name="pencil" size={16} /> Gyakorló feladatok</a>
          {quizHref && <Link href={quizHref} className="btn-primary px-3 py-1.5 text-sm"><Icon name="check" size={16} /> Ellenőrző kvíz</Link>}
        </nav>
      </PageHeader>

      <Container className="max-w-4xl">
        <Protected need={{ access: topic.access, topicId: topic.id }}>
          <div className="space-y-12">
            {formulas.length > 0 && (
              <section className="rounded-2xl border border-teal-100 bg-teal-50/60 p-5">
                <h2 className="eyebrow">Képlet</h2>
                {formulas.map((f, i) => (
                  <div key={i} className="mt-2 text-lg text-ink">
                    <MathText text={f} />
                  </div>
                ))}
              </section>
            )}

            {/* The topic's one explainer video. Test items' own solution videos are shown in the test evaluation. */}
            <section id="video" className="scroll-mt-24">
              <h2 className="font-display text-2xl font-bold text-navy-800">Videó</h2>
              <p className="mt-1 text-muted">A témakör rövid magyarázata – nézd meg, mielőtt a gyakorló feladatokba kezdesz.</p>
              <div className="card mt-5 overflow-hidden">
                {topic.videoUrl ? (
                  <video controls preload="metadata" className="aspect-video w-full bg-navy-900" src={topic.videoUrl}>
                    A böngésződ nem tudja lejátszani a videót.
                  </video>
                ) : (
                  <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-navy-800 text-center text-navy-100">
                    <span className="text-4xl" aria-hidden>▶</span>
                    <span className="font-semibold">A témakör videója hamarosan elérhető</span>
                  </div>
                )}
              </div>
            </section>

            <section id="gyakorlo" className="scroll-mt-24">
              <h2 className="font-display text-2xl font-bold text-navy-800">Gyakorló feladatok</h2>
              <p className="mt-1 text-muted">Oldd meg a füzetedben, majd ellenőrizd a megoldást.</p>
              {practiceSets.length === 0 ? (
                <p className="mt-5 text-muted">Hamarosan.</p>
              ) : (
                <div className="mt-5 space-y-8">
                  {practiceSets.map((set) => (
                    <div key={set.id}>
                      {practiceSets.length > 1 && (
                        <h3 className="mb-3 font-display text-lg font-semibold text-navy-800">{set.title}</h3>
                      )}
                      <Protected need={{ access: strictest(set.access, topic.access), topicId: topic.id }}>
                        <PracticeList items={set.items} />
                      </Protected>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {quizzes.length > 0 && (
              <section id="kvizek" className="scroll-mt-24 rounded-2xl bg-navy-800 p-6 text-white sm:p-8">
                <h2 className="font-display text-xl font-bold">Ellenőrizd magad!</h2>
                <ul className="mt-4 space-y-3">
                  {quizzes.map((q) => (
                    <li key={q.id} className="flex flex-col items-start gap-3 rounded-xl bg-white/5 p-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-semibold">{q.title}</p>
                        <p className="text-sm text-navy-100">{q.questions.length} kérdés, 4 válaszlehetőséggel. Az eredményt a végén látod.</p>
                      </div>
                      <Link
                        href={`/temakorok/${topic.id}/kviz/${q.id}`}
                        className="btn-primary bg-gold-400 text-navy-900 hover:bg-gold-100 sm:ml-auto"
                      >
                        Kvíz indítása
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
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
      <div className="h-40 rounded-2xl bg-navy-50" />
    </div>
  );
}
