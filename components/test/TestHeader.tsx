import Link from "next/link";
import { EXAM_PARTS, partLabel, type ExamPart, type MockTest } from "@/lib/content/types";

/**
 * Header of a mock test: quick switch between tests, and the choice the student
 * makes – the whole exam on one sheet, or one part at a time.
 */
export function TestHeader({ test, tests, active }: { test: MockTest; tests: MockTest[]; active: "teljes" | ExamPart }) {
  const tab = (isActive: boolean) =>
    `shrink-0 rounded-t-xl border border-b-0 px-3 py-2.5 font-display sm:px-5 sm:py-3 text-sm font-semibold transition ${
      isActive ? "border-line bg-paper text-navy-800" : "border-transparent text-muted hover:text-navy-800"
    }`;

  return (
    <div className="border-b border-line bg-white">
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <Link href="/probatetelek" className="text-sm font-semibold text-teal-700 hover:underline">
          ← Összes próbatétel
        </Link>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-navy-800 sm:text-4xl">{test.title}</h1>

        {tests.length > 1 && (
          <nav className="mt-4 flex flex-wrap gap-2" aria-label="Próbatételek">
            {tests.map((t) => (
              <Link
                key={t.number}
                href={`/probatetelek/${t.number}/teljes`}
                aria-current={t.number === test.number ? "page" : undefined}
                className={`rounded-full px-3 py-1 text-sm font-semibold transition ${
                  t.number === test.number ? "bg-navy-800 text-white" : "bg-navy-50 text-navy-700 hover:bg-navy-100"
                }`}
              >
                {t.number}.
              </Link>
            ))}
          </nav>
        )}

        <p className="mt-4 max-w-2xl text-muted">
          Megoldhatod <strong className="text-navy-800">egyben a teljes tételt</strong>, mint az érettségin, vagy{" "}
          <strong className="text-navy-800">részenként</strong> – ahogy neked jobb.
        </p>

        <nav className="mt-5 -mb-px flex gap-1 overflow-x-auto" aria-label="Teljes tétel vagy részek">
          <Link href={`/probatetelek/${test.number}/teljes`} aria-current={active === "teljes" ? "page" : undefined} className={tab(active === "teljes")}>
            Teljes tétel
          </Link>
          <span aria-hidden className="mx-1 self-center text-line">
            |
          </span>
          {EXAM_PARTS.map((p) => {
            const count = test.parts.find((x) => x.part === p)?.items.length ?? 0;
            return (
              <Link key={p} href={`/probatetelek/${test.number}/${p}`} aria-current={active === p ? "page" : undefined} className={tab(active === p)}>
                {partLabel(p)}
                {count === 0 && <span className="ml-2 rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-muted">hamarosan</span>}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
