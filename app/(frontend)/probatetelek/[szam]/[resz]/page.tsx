import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Protected } from "@/components/auth/Protected";
import { Container } from "@/components/layout/PageHeader";
import { TestHeader } from "@/components/test/TestHeader";
import { TestPlayer } from "@/components/test/TestPlayer";
import { article, EXAM_PARTS, partLabel, type ExamPart } from "@/lib/content/types";
import { getTest, getTests, topicRefs } from "@/lib/data";
import { getSiteTexts } from "@/lib/data/site-texts";

type Params = PageProps<"/probatetelek/[szam]/[resz]">["params"];

export async function generateStaticParams() {
  const tests = await getTests();
  // At least one entry is required for prerendering; an unknown test renders notFound().
  const all = tests.flatMap((t) => EXAM_PARTS.map((p) => ({ szam: String(t.number), resz: String(p) })));
  return all.length ? all : [{ szam: "1", resz: "1" }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { szam, resz } = await params;
  const test = await getTest(Number(szam));
  return { title: test ? `${test.title} – ${partLabel(Number(resz) as ExamPart)}` : "Próbatétel" };
}

export default function TestPartPage({ params }: PageProps<"/probatetelek/[szam]/[resz]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TestPartContent params={params} />
    </Suspense>
  );
}

async function TestPartContent({ params }: { params: Params }) {
  const { szam, resz } = await params;
  const part = Number(resz) as ExamPart;
  const test = await getTest(Number(szam));
  if (!test || !EXAM_PARTS.includes(part)) notFound();
  const tests = await getTests();
  const items = test.parts.find((p) => p.part === part)?.items ?? [];

  return (
    <>
      <TestHeader test={test} tests={tests} active={part} />

      <Container className="max-w-4xl">
        {items.length > 0 ? (
          <Protected
            need={{ access: test.access, testNumber: test.number }}
            guest={
              test.guestTrial && part === 1 ? (
                <TestPlayer testNumber={test.number} resultKey={`${test.id}-${part}`} title={test.title} sections={[{ part, items }]} topics={await topicRefs()} guest guestTexts={(await getSiteTexts()).test} />
              ) : undefined
            }
          >
            <TestPlayer testNumber={test.number} resultKey={`${test.id}-${part}`} title={test.title} sections={[{ part, items }]} topics={await topicRefs()} />
          </Protected>
        ) : (
          <div className="card p-8 text-center">
            <h2 className="font-display text-xl font-semibold text-navy-800">
              {article(test.title, true)} {test.title} {partLabel(part)}e hamarosan érkezik
            </h2>
            <p className="mt-2 text-muted">Addig is oldd meg a többi részt, vagy gyakorolj a témakörök között.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href={`/probatetelek/${test.number}/1`} className="btn-primary">
                {partLabel(1)}
              </Link>
              <Link href="/temakorok" className="btn-secondary">
                Témakörök
              </Link>
            </div>
          </div>
        )}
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
