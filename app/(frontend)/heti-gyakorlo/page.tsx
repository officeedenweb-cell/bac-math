import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Protected } from "@/components/auth/Protected";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { MathText } from "@/components/MathText";
import { PracticeList } from "@/components/topic/PracticeList";
import { getWeeklyPractice } from "@/lib/data/weekly";
import { weekKeyOf } from "@/lib/weekly";

export const metadata: Metadata = { title: "Heti gyakorló" };

export default function WeeklyPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WeeklyContent />
    </Suspense>
  );
}

async function WeeklyContent() {
  // Which week it is depends on today: request time, not the prerender.
  await connection();
  const weekly = await getWeeklyPractice(weekKeyOf(new Date()));

  if (!weekly)
    return (
      <>
        <PageHeader eyebrow="Heti gyakorló" title="E heti gyakorló" />
        <Container className="max-w-4xl">
          <p className="text-muted">Ezen a héten még nincs heti gyakorló – nézz vissza hamarosan!</p>
        </Container>
      </>
    );

  return (
    <>
      <PageHeader eyebrow={`Heti gyakorló · ${weekly.label}`} title={weekly.set.title}>
        {weekly.topic && (
          <p className="mt-3 text-muted">
            Témakör:{" "}
            <Link href={`/temakorok/${weekly.topic.id}`} className="font-semibold text-teal-700 hover:underline">
              {weekly.topic.title}
            </Link>
          </p>
        )}
      </PageHeader>
      <Container className="max-w-4xl">
        {/* The weekly practice belongs to the full package (Teljes csomag). */}
        <Protected need={{ access: "premium" }}>
          <div className="space-y-6">
            {weekly.note && (
              <div className="rounded-2xl border border-gold-400/40 bg-gold-100/50 p-5">
                <p className="eyebrow text-navy-700">A tanárnő üzenete</p>
                <p className="mt-1 whitespace-pre-line text-ink">{weekly.note}</p>
              </div>
            )}
            {weekly.set.intro && (
              <section className="rounded-2xl border border-teal-100 bg-teal-50/60 p-5">
                <h2 className="eyebrow">Képlet</h2>
                <div className="mt-2 text-lg text-ink">
                  <MathText text={weekly.set.intro} />
                </div>
              </section>
            )}
            <p className="text-muted">Oldd meg a füzetedben, majd ellenőrizd a megoldást. Jövő hétfőn új feladatsor érkezik.</p>
            <PracticeList items={weekly.set.items} />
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
    </div>
  );
}
