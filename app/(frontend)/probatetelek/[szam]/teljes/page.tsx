import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Protected } from "@/components/auth/Protected";
import { Container } from "@/components/layout/PageHeader";
import { TestHeader } from "@/components/test/TestHeader";
import { TestPlayer } from "@/components/test/TestPlayer";
import { getTest, getTests, topicRefs } from "@/lib/data";
import { getSiteTexts } from "@/lib/data/site-texts";

type Params = PageProps<"/probatetelek/[szam]/teljes">["params"];

export async function generateStaticParams() {
  const tests = await getTests();
  return tests.length ? tests.map((t) => ({ szam: String(t.number) })) : [{ szam: "1" }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { szam } = await params;
  const test = await getTest(Number(szam));
  return { title: test ? `${test.title} – teljes tétel` : "Próbatétel" };
}

/** The whole exam on one sheet (all parts that have items), like on the real exam day. */
export default function WholeTestPage({ params }: PageProps<"/probatetelek/[szam]/teljes">) {
  return (
    <Suspense fallback={<div className="mx-auto h-64 max-w-4xl animate-pulse rounded-2xl bg-navy-50" />}>
      <WholeTestContent params={params} />
    </Suspense>
  );
}

async function WholeTestContent({ params }: { params: Params }) {
  const { szam } = await params;
  const test = await getTest(Number(szam));
  if (!test) notFound();
  const tests = await getTests();
  const sections = test.parts.filter((p) => p.items.length > 0);
  const missing = test.parts.filter((p) => p.items.length === 0).map((p) => p.part);
  const part1 = test.parts.find((p) => p.part === 1);
  const topics = await topicRefs();

  return (
    <>
      <TestHeader test={test} tests={tests} active="teljes" />
      <Container className="max-w-4xl">
        {sections.length > 0 ? (
          <Protected
            need={{ access: test.access, testNumber: test.number }}
            guest={
              test.guestTrial && part1 && part1.items.length > 0 ? (
                <TestPlayer testNumber={test.number} resultKey={`${test.id}-1`} title={test.title} sections={[part1]} topics={topics} guest guestTexts={(await getSiteTexts()).test} />
              ) : undefined
            }
          >
            <TestPlayer testNumber={test.number} resultKey={`${test.id}-teljes`} title={test.title} sections={sections} missingParts={missing} topics={topics} />
          </Protected>
        ) : (
          <div className="card p-8 text-center">
            <h2 className="font-display text-xl font-semibold text-navy-800">Ez a próbatétel hamarosan érkezik</h2>
            <Link href="/probatetelek" className="btn-secondary mt-6">
              Összes próbatétel
            </Link>
          </div>
        )}
      </Container>
    </>
  );
}
