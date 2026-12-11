import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MathText } from "@/components/MathText";
import { ViewerSwitch } from "@/components/auth/ViewerSwitch";
import { ordinalLabel } from "@/lib/content/types";
import { getAllQuizzes, getPracticeSetsForTopic, getTests, getTopicGroups, getTopics } from "@/lib/data";
import { getSiteTexts } from "@/lib/data/site-texts";
import { fillText, type FeatureLink } from "@/lib/content/site-texts";
import { IconTile, type IconName } from "@/components/Icon";
import { Plans } from "@/components/Plans";
import { DailyPractice } from "@/components/practice/DailyPractice";
import { Suspense } from "react";

export default async function Home() {
  const [topics, groups, tests, quizzes, texts] = await Promise.all([getTopics(), getTopicGroups(), getTests(), getAllQuizzes(), getSiteTexts()]);
  const t = texts.home;
  const practiceCount = (await Promise.all(topics.map((t) => getPracticeSetsForTopic(t.id)))).flat().reduce((n, p) => n + p.items.length, 0);
  const allItems = tests.flatMap((t) => t.parts.flatMap((p) => p.items));
  const stats = [
    { n: tests.length, label: "próbatétel" },
    { n: topics.length, label: "témakör" },
    { n: quizzes.reduce((n, q) => n + q.questions.length, 0), label: "kvízkérdés" },
    { n: practiceCount, label: "gyakorló feladat" },
    { n: allItems.filter((i) => i.videoUrl).length + topics.filter((t) => t.videoUrl).length, label: "videó" },
  ].filter((s) => s.n > 0);

  // The test a visitor can try without registering (its Part I).
  const trial = tests.find((t) => t.guestTrial && (t.parts.find((p) => p.part === 1)?.items.length ?? 0) > 0);
  const trialHref = trial ? `/probatetelek/${trial.number}/1` : "/probatetelek";
  const firstHref = tests[0] ? `/probatetelek/${tests[0].number}/teljes` : "/probatetelek";
  const hrefOf: Record<FeatureLink, string> = {
    firstTest: firstHref,
    tests: "/probatetelek",
    topics: "/temakorok",
    practice: "/gyakorlas",
    resources: "/segedanyagok",
    register: "/regisztracio",
  };

  // Hero example: item 3 of part I of the first test (falls back to its first item).
  const firstPart = tests[0]?.parts.find((p) => p.part === 1)?.items ?? [];
  const sample = firstPart.find((i) => i.number === 3) ?? firstPart[0];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line bg-white">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 -right-40 h-[520px] w-[520px] rounded-full bg-gradient-to-br from-teal-100 via-navy-50 to-transparent opacity-80"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div>
            <p className="eyebrow">{t.eyebrow}</p>
            <h1 className="mt-3 font-display text-4xl leading-[1.1] font-bold tracking-tight text-navy-800 sm:text-5xl">
              {t.titleMain} <span className="text-teal-600">{t.titleAccent}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">{t.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ViewerSwitch
                guest={
                  <>
                    <Link href={trialHref} className="btn-primary px-6 py-3 text-lg">
                      {trial ? t.trialButton : "Próbatételek"}
                    </Link>
                    <Link href="/regisztracio" className="btn-secondary px-6 py-3 text-lg">
                      {t.registerButton}
                    </Link>
                  </>
                }
                member={
                  <>
                    <Link href="/probatetelek" className="btn-primary px-6 py-3 text-lg">
                      Próbatételek megnyitása
                    </Link>
                    <Link href="/gyakorlas" className="btn-secondary px-6 py-3 text-lg">
                      Vegyes gyakorlás
                    </Link>
                  </>
                }
              />
            </div>
            {trial && (
              <ViewerSwitch
                guest={
                  <p className="mt-3 text-sm text-muted">
                    {fillText(t.trialNote, { próbatétel: trial.title })}
                  </p>
                }
              />
            )}
          </div>

          {sample && (
            <div className="card relative p-6 shadow-lg shadow-navy-900/5">
              <div className="flex items-center justify-between">
                <span className="eyebrow">I. rész · {ordinalLabel(sample.label)} feladat</span>
                <span className="rounded-full bg-navy-50 px-2.5 py-1 text-xs font-semibold text-navy-700">I. rész</span>
              </div>
              <p className="mt-3 text-lg text-ink">
                <MathText text={sample.prompt} />
              </p>
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-bad-600/30 bg-bad-50 px-4 py-3">
                <span className="text-sm text-muted">Válaszod:</span>
                <span className="font-semibold text-bad-600">2</span>
                <span className="ml-auto text-sm font-semibold text-bad-600">Hibás</span>
              </div>
              <div className="mt-4 rounded-xl bg-navy-50 p-4">
                <p className="text-sm font-semibold text-navy-800">Elhibáztad a 3. feladatot, ezért nézd meg:</p>
                <ul className="mt-2 space-y-1.5 text-sm text-navy-700">
                  <li className="flex gap-2"><Dot /> a megoldóvideót (2–3 perc)</li>
                  <li className="flex gap-2"><Dot /> oldd meg a gyakorló feladatokat</li>
                  <li className="flex gap-2"><Dot /> ellenőrizd magad a kvízzel</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Weekly practice + flashcards: the daily habit, first thing after the hero (depends on today: streamed in). */}
      <Suspense fallback={null}>
        <DailyPractice />
      </Suspense>

      {/* Numbers */}
      {stats.length > 0 && (
        <section className="border-b border-line bg-paper">
          <ul className="mx-auto flex max-w-6xl flex-wrap justify-center gap-x-10 gap-y-4 px-4 py-6 sm:px-6">
            {stats.map((s) => (
              <li key={s.label} className="text-center">
                <span className="block font-display text-3xl font-bold text-navy-800">{s.n}</span>
                <span className="text-sm text-muted">{s.label}</span>
              </li>
            ))}
          </ul>
        </section>
      )}


      {/* Everything you can do */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <p className="eyebrow">{t.featuresEyebrow}</p>
        <h2 className="mt-1 font-display text-2xl font-bold text-navy-800 sm:text-3xl">{t.featuresTitle}</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {t.features.map((f, k) => (
            <Feature
              key={k}
              href={hrefOf[f.link] ?? firstHref}
              icon={f.icon as IconName}
              title={f.title}
              badge={trial && f.link === "firstTest" && k === 0 ? "I. rész: regisztráció nélkül is" : undefined}
            >
              {f.text}
            </Feature>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-display text-2xl font-bold text-navy-800 sm:text-3xl">{t.howTitle}</h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {t.steps.map((s, i) => (
              <li key={i} className="card p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 font-display text-lg font-bold text-teal-700">
                  {i + 1}
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold text-navy-800">{s.title}</h3>
                <p className="mt-2 text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Topics */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">{t.topicsEyebrow}</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-navy-800 sm:text-3xl">{t.topicsTitle}</h2>
          </div>
          <Link href="/temakorok" className="btn-ghost">Összes témakör →</Link>
        </div>
        {/* The big categories per exam part (the topics themselves are on /temakorok). */}
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {([1, 2, 3] as const).map((part) => (
            <div key={part}>
              <p className="mb-2 text-xs font-bold tracking-wide text-teal-700 uppercase">{"I".repeat(part)}. rész</p>
              <ul className="space-y-2">
                {groups
                  .filter((g) => g.part === part)
                  .map((g) => {
                    const n = topics.filter((x) => x.groupId === g.id).length;
                    return (
                      <li key={g.id}>
                        <Link
                          href={`/temakorok?resz=${part}#csoport-${g.id}`}
                          className="group flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 transition hover:border-teal-500 hover:bg-teal-50/40"
                        >
                          <span className="font-semibold text-navy-800 group-hover:text-teal-700">{g.title}</span>
                          <span className="ml-auto text-xs text-muted">{n ? `${n} témakör` : "hamarosan"}</span>
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Packages */}
      <section id="csomagok" className="border-y border-line bg-white">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <div className="text-center">
            <p className="eyebrow">{texts.plans.eyebrow}</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-navy-800 sm:text-3xl">{texts.plans.title}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted">{texts.plans.lead}</p>
          </div>
          <Plans texts={texts.plans} />
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-center gap-6 rounded-3xl bg-navy-800 px-6 py-12 text-center text-white sm:px-12">
          <Image src="/logo.png" alt="" width={72} height={72} className="rounded-2xl bg-white p-1" />
          <ViewerSwitch
            guest={
              <>
                <h2 className="font-display text-2xl font-bold sm:text-3xl">{t.ctaGuestTitle}</h2>
                <p className="max-w-xl text-navy-100">
                  {t.ctaGuestText}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link href="/regisztracio" className="btn-primary bg-gold-400 px-6 py-3 text-lg text-navy-900 hover:bg-gold-100">
                    {t.registerButton}
                  </Link>
                  {trial && (
                    <Link href={trialHref} className="btn-secondary border-white/40 bg-transparent px-6 py-3 text-lg text-white hover:bg-white/10">
                      Kipróbálom előbb
                    </Link>
                  )}
                </div>
              </>
            }
            member={
              <>
                <h2 className="font-display text-2xl font-bold sm:text-3xl">{t.ctaMemberTitle}</h2>
                <p className="max-w-xl text-navy-100">{t.ctaMemberText}</p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link href={firstHref} className="btn-primary bg-gold-400 px-6 py-3 text-lg text-navy-900 hover:bg-gold-100">
                    Próbatétel indítása
                  </Link>
                  <Link href="/gyakorlas" className="btn-secondary border-white/40 bg-transparent px-6 py-3 text-lg text-white hover:bg-white/10">
                    Vegyes gyakorlás
                  </Link>
                </div>
              </>
            }
          />
        </div>
      </section>
    </>
  );
}

function Feature({ href, icon, title, badge, children }: { href: string; icon: IconName; title: string; badge?: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="card group flex h-full flex-col p-6 transition hover:border-teal-500 hover:shadow-md">
        <IconTile name={icon} />
        <h3 className="mt-3 font-display text-lg font-semibold text-navy-800 group-hover:text-teal-700">{title}</h3>
        {badge && <span className="mt-1 w-fit rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700">{badge}</span>}
        <p className="mt-2 flex-1 text-muted">{children}</p>
        <span className="mt-4 text-sm font-semibold text-teal-700">Megnézem →</span>
      </Link>
    </li>
  );
}

const Dot = () => <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />;
