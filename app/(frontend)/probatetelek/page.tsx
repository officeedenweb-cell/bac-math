import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { EXAM_PARTS, partLabel } from "@/lib/content/types";
import { getTests } from "@/lib/data";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Próbatételek" };

/** Overview of all mock exams and their parts (I, II, III). */
export default async function TestsOverview() {
  const [tests, texts] = await Promise.all([getTests(), getSiteTexts()]);
  const h = texts.pages.tests;
  return (
    <>
      <PageHeader eyebrow={h.eyebrow} title={h.title} lead={h.lead} />
      <Container>
        {tests.length === 0 ? (
          <p className="card p-8 text-center text-muted">Az első próbatétel hamarosan érkezik.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tests.map((t) => (
              <li key={t.id} className="card flex flex-col p-5">
                <h2 className="font-display text-xl font-bold text-navy-800">{t.title}</h2>
                {t.parts.some((x) => x.items.length > 0) && (
                  <Link href={`/probatetelek/${t.number}/teljes`} className="btn-primary mt-4">
                    Teljes tétel egyben
                  </Link>
                )}
                <p className="mt-4 text-sm font-semibold text-muted">vagy részenként:</p>
                <ul className="mt-2 space-y-2">
                  {EXAM_PARTS.map((p) => {
                    const count = t.parts.find((x) => x.part === p)?.items.length ?? 0;
                    return (
                      <li key={p}>
                        {count > 0 ? (
                          <Link
                            href={`/probatetelek/${t.number}/${p}`}
                            className="flex items-center justify-between rounded-xl border border-line px-4 py-3 font-semibold text-navy-800 transition hover:border-teal-500 hover:bg-teal-50/40"
                          >
                            {partLabel(p)}
                            <span className="text-sm font-normal text-muted">{count} feladat →</span>
                          </Link>
                        ) : (
                          <span className="flex items-center justify-between rounded-xl border border-dashed border-line px-4 py-3 text-muted">
                            {partLabel(p)}
                            <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs font-semibold">hamarosan</span>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}
