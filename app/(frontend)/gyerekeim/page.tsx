import config from "@payload-config";
import type { Metadata } from "next";
import Link from "next/link";
import { getPayload } from "payload";
import { Suspense } from "react";
import { MathText } from "@/components/MathText";
import { LoginNotice } from "@/components/auth/Notices";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { getCurrentViewer } from "@/lib/access/server";
import { getAllQuizzes, getTests } from "@/lib/data";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Gyerekeim" };

export default async function ChildrenPage() {
  const h = (await getSiteTexts()).pages.children;
  return (
    <>
      <PageHeader eyebrow={h.eyebrow} title={h.title} lead={h.lead} />
      <Container className="max-w-4xl">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-navy-50" />}>
          <Children />
        </Suspense>
      </Container>
    </>
  );
}

const fmtDate = (d: string) =>
  new Date(d).toLocaleString("hu-HU", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" });
const fmtDuration = (sec?: number | null) => (sec == null ? "" : sec < 60 ? `${sec} mp` : `${Math.round(sec / 60)} perc`);
const relId = (v: unknown) => Number(v && typeof v === "object" && "id" in v ? (v as { id: number }).id : v);

async function Children() {
  const viewer = await getCurrentViewer();
  if (!viewer) return <LoginNotice />;
  if (viewer.user.role !== "parent") {
    return (
      <div className="card p-6 text-muted">
        Ez az oldal a szülői fiókoknak szól. Diákként a <Link href="/fiok" className="font-semibold text-teal-700 hover:underline">Fiókom</Link>{" "}
        oldalon hívhatod meg a szülődet.
      </div>
    );
  }
  if (!viewer.family.length) {
    return <div className="card p-6 text-muted">Még nincs gyermek a fiókjához kapcsolva. A tanár vagy a gyermeke tudja hozzáadni.</div>;
  }

  // Only the parent's own children: ids come from the parent's account, never from the request.
  const payload = await getPayload({ config });
  const childIds = viewer.family.map((c) => c.id);
  const [results, topics, tests, quizzes] = await Promise.all([
    payload.find({ collection: "results", where: { user: { in: childIds } }, sort: "-createdAt", limit: 300, depth: 0, overrideAccess: true }),
    payload.find({ collection: "topics", pagination: false, depth: 0, overrideAccess: true }),
    getTests(),
    getAllQuizzes(),
  ]);
  const topicById = new Map(topics.docs.map((t) => [t.id, t]));

  // Item id → what the task was and what was accepted (to show next to the child's answer).
  const tasks = new Map<string, { prompt: string; correct: string[] }>();
  for (const t of tests) for (const p of t.parts) for (const it of p.items) tasks.set(it.id, { prompt: it.prompt, correct: it.answers });
  for (const q of quizzes) for (const x of q.questions) tasks.set(x.id, { prompt: x.prompt, correct: [x.correct] });

  return (
    <div className="space-y-10">
      {viewer.family.map((child) => {
        const mine = results.docs.filter((r) => relId(r.user) === child.id);
        const items = mine.flatMap((r) => r.items ?? []);
        const byTopic = new Map<number, { ok: number; all: number }>();
        for (const it of items) {
          const id = relId(it.topic);
          if (!id) continue;
          const s = byTopic.get(id) ?? { ok: 0, all: 0 };
          s.all++;
          if (it.correct) s.ok++;
          byTopic.set(id, s);
        }
        const topicRows = [...byTopic.entries()]
          .map(([id, s]) => ({ topic: topicById.get(id), ...s, pct: Math.round((s.ok / s.all) * 100) }))
          .filter((r) => r.topic)
          .sort((a, b) => a.pct - b.pct);
        const avg = mine.length ? Math.round(mine.reduce((n, r) => n + (r.percent ?? 0), 0) / mine.length) : null;

        return (
          <section key={child.id} className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-navy-800">{child.name || child.email}</h2>
              {child.name && <span className="text-sm text-muted">{child.email}</span>}
            </div>

            {mine.length === 0 ? (
              <div className="card p-6 text-muted">Még nem töltött ki próbatételt vagy kvízt.</div>
            ) : (
              <>
                <ul className="grid gap-3 sm:grid-cols-3">
                  <Fact big={String(mine.length)} small="kitöltés összesen" />
                  <Fact big={`${avg}%`} small="átlagos eredmény" />
                  <Fact big={fmtDate(mine[0].createdAt).split(" ").slice(0, 3).join(" ")} small="utoljára gyakorolt" />
                </ul>

                {topicRows.length > 0 && (
                  <div className="card p-5 sm:p-6">
                    <h3 className="font-display text-lg font-semibold text-navy-800">Témakörönként</h3>
                    <p className="text-sm text-muted">A legtöbb hibával járó témakörök elöl – ezeket érdemes gyakorolni.</p>
                    <ul className="mt-4 space-y-3">
                      {topicRows.map((r) => (
                        <li key={r.topic!.id}>
                          <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="text-ink">
                              {r.topic!.title}
                            </span>
                            <span className="shrink-0 font-semibold text-navy-800">
                              {r.ok} / {r.all} · {r.pct}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-navy-50">
                            <div
                              className={`h-full rounded-full ${r.pct >= 80 ? "bg-ok-600" : r.pct >= 50 ? "bg-gold-400" : "bg-bad-600"}`}
                              style={{ width: `${r.pct}%` }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="card p-5 sm:p-6">
                  <h3 className="font-display text-lg font-semibold text-navy-800">Kitöltések</h3>
                  <p className="text-sm text-muted">Kattintson egy sorra a feladatokért és a válaszokért.</p>
                  <ul className="mt-3 divide-y divide-line">
                    {mine.slice(0, 30).map((r) => (
                      <li key={r.id}>
                        <details className="group py-3">
                          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1">
                            <span className="min-w-0 flex-1 font-semibold text-ink">{r.title}</span>
                            <span className="text-sm text-muted">{fmtDate(r.createdAt)}</span>
                            {r.durationSec != null && <span className="text-sm text-muted">{fmtDuration(r.durationSec)}</span>}
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${
                                (r.percent ?? 0) >= 80 ? "bg-ok-50 text-ok-600" : (r.percent ?? 0) >= 50 ? "bg-gold-100 text-gold-600" : "bg-bad-50 text-bad-600"
                              }`}
                            >
                              {r.score} / {r.total}
                            </span>
                            <span aria-hidden className="text-muted transition group-open:rotate-180">▾</span>
                          </summary>
                          <ol className="mt-3 space-y-3">
                            {(r.items ?? []).map((it, k) => {
                              // Stored with the result (as it was then); older results: the current task.
                              const task = it.prompt ? { prompt: it.prompt, correct: (it.expected ?? "").split("\n") } : tasks.get(it.itemId ?? "");
                              return (
                                <li key={k} className={`rounded-xl border-l-4 bg-paper p-4 ${it.correct ? "border-l-ok-600" : "border-l-bad-600"}`}>
                                  <p className="text-sm font-semibold text-muted">
                                    {it.part ? `${"I".repeat(it.part)}. rész · ` : ""}
                                    {it.label}. feladat · {it.correct ? "Helyes" : it.given ? "Hibás" : "Nincs válasz"}
                                  </p>
                                  {task ? (
                                    <p className="mt-1 text-ink">
                                      <MathText text={task.prompt} />
                                    </p>
                                  ) : (
                                    <p className="mt-1 text-sm text-muted">(Ez a feladat azóta megváltozott vagy törlődött.)</p>
                                  )}
                                  <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                                    <p>
                                      <span className="block text-muted">A gyermek válasza</span>
                                      <span className={it.correct ? "text-ok-600" : "text-bad-600"}>{it.given ? <MathText text={it.given} /> : "—"}</span>
                                    </p>
                                    {task && (
                                      <p>
                                        <span className="block text-muted">Helyes válasz</span>
                                        <MathText text={task.correct[0] ?? ""} />
                                      </p>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ol>
                        </details>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

const Fact = ({ big, small }: { big: string; small: string }) => (
  <li className="card p-4">
    <span className="block font-display text-2xl font-bold text-navy-800">{big}</span>
    <span className="text-sm text-muted">{small}</span>
  </li>
);
