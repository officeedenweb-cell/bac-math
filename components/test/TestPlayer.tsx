"use client";
import katex from "katex";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useState } from "react";
import { MathText } from "@/components/MathText";
import { SolutionReveal } from "@/components/SolutionReveal";
import { TeacherHint } from "@/components/TeacherHint";
import { answerShape, checkAnswer } from "@/lib/answers/check";
import { typedToLatex } from "@/lib/answers/preview";
import { useUser } from "@/lib/auth/client";
import { article, ordinalLabel, partLabel, type ExamPart, type TestItem } from "@/lib/content/types";
import type { TopicRef } from "@/lib/data";
import { saveTestResult, shuffle, useStored, type TestResult } from "@/lib/progress";
import { sendSelfCheck, sendTestAttempt } from "@/lib/results/client";
import { AnswerGuide } from "./AnswerGuide";
import { AnswerInput, DerivationInput } from "./AnswerInput";
import { ChoiceInput } from "./ChoiceInput";
import { Icon } from "@/components/Icon";
import { SITE_TEXT_DEFAULTS, type SiteTexts } from "@/lib/content/site-texts";
import { openVideo, VideoReveal } from "./VideoReveal";

/** Part I: every item is worth 5 points on the exam (6 × 5 = 30). Other parts are scored differently (not yet). */
const PART1_POINTS_PER_ITEM = 5;

type Phase = "intro" | "running" | "done";

export interface TestSection {
  part: ExamPart;
  items: TestItem[];
}

/**
 * A mock exam sheet: one part (section) or the whole exam (several sections on
 * one sheet, like on the real exam). Typed answers, one submission, evaluation at the end.
 */
export function TestPlayer({
  resultKey,
  testNumber,
  title,
  sections,
  missingParts = [],
  topics,
  guest = false,
  guestTexts,
}: {
  /** Storage key for the last result, unique per test + mode (part / whole exam). */
  resultKey: string;
  /** Which test this is – the attempt is saved under it for logged-in students. */
  testNumber: number;
  title: string;
  sections: TestSection[];
  /** Whole-exam mode: parts that have no items yet (shown as "hamarosan"). */
  missingParts?: ExamPart[];
  topics: Record<string, TopicRef>;
  /** Free sample for a visitor who is not logged in: notes + registration offer at the end. */
  guest?: boolean;
  /** Admin-editable texts of the free sample (Oldalszövegek → Próbatétel). */
  guestTexts?: SiteTexts["test"];
}) {
  const gt = guestTexts ?? SITE_TEXT_DEFAULTS.test;
  const user = useUser();
  const last = useStored<TestResult>(user?.id, "test", resultKey);
  const whole = sections.length > 1 || missingParts.length > 0;
  // One flat list for answers/results; `part` travels with each item.
  const flat = sections.flatMap((s) => s.items.map((item) => ({ part: s.part, item })));
  // Index of each section's first item in `flat` (answers/results are stored flat).
  const offsets = sections.map((_, si) => sections.slice(0, si).reduce((n, s) => n + s.items.length, 0));
  const [phase, setPhase] = useState<Phase>("intro");
  const [answers, setAnswers] = useState<string[]>(() => flat.map(() => ""));
  // Multiple-choice options, shuffled anew at every start.
  const [options, setOptions] = useState<string[][]>(() => flat.map(() => []));
  const [result, setResult] = useState<TestResult | null>(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [startedAt, setStartedAt] = useState<string | null>(null);

  const empty = answers.filter((a) => !a.trim()).length;
  const heading = whole ? `${title} – teljes tétel` : `${title} – ${partLabel(sections[0].part)}`;

  function start() {
    setAnswers(flat.map(() => ""));
    setOptions(flat.map(({ item }) => (item.kind === "choice" ? shuffle([item.answers[0], ...(item.distractors ?? [])]) : [])));
    setResult(null);
    setConfirmEmpty(false);
    setStartedAt(new Date().toISOString());
    setPhase("running");
    window.scrollTo({ top: 0 });
  }

  function submit() {
    if (empty > 0 && !confirmEmpty) {
      setConfirmEmpty(true);
      return;
    }
    const r: TestResult = {
      testId: resultKey,
      date: new Date().toISOString(),
      answers,
      // A proof counts once the student has compared it with the solution (below, after submitting).
      correct: flat.map(({ item }, i) =>
        item.kind === "proof" ? false : item.kind === "choice" ? answers[i] === item.answers[0] : checkAnswer(answers[i], item.answers),
      ),
      assessed: flat.map(() => null),
    };
    saveTestResult(user?.id, r);
    // Logged-in students: stored in the database (graded again on the server).
    if (user && !guest) {
      sendTestAttempt({
        testNumber,
        mode: whole ? "whole" : "part",
        answers: flat.map(({ item }, i) => ({ id: item.id, answer: answers[i] })),
        startedAt: startedAt ?? undefined,
      });
    }
    setResult(r);
    setPhase("done");
    window.scrollTo({ top: 0 });
  }

  /** The student's verdict on a proof after comparing it with the solution (can be changed). */
  function assess(i: number, ok: boolean) {
    if (!result) return;
    const r: TestResult = {
      ...result,
      correct: result.correct.map((c, k) => (k === i ? ok : c)),
      assessed: flat.map((_, k) => (k === i ? ok : (result.assessed?.[k] ?? null))),
    };
    saveTestResult(user?.id, r);
    setResult(r);
    if (user && !guest) sendSelfCheck({ testNumber, itemId: flat[i].item.id, ok });
  }

  /** "3. feladat" or, on the whole-exam sheet, "I. rész 3. feladat". */
  const itemName = (part: ExamPart, label: string) => (whole ? `${partLabel(part)} ${ordinalLabel(label)}` : ordinalLabel(label));

  if (phase === "intro") {
    return (
      <div className="card p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold text-navy-800">{heading}</h2>
        <ul className="mt-4 grid gap-3 text-muted sm:grid-cols-3">
          <Fact
            big={String(flat.length)}
            small={whole ? `feladat – ${sections.map((s) => partLabel(s.part)).join(", ")}` : `feladat – ${partLabel(sections[0].part)}`}
          />
          {flat.every(({ item }) => item.kind === "choice") ? (
            <Fact big="választasz" small="a négy lehetőség közül (A–D)" />
          ) : flat.some(({ item }) => item.kind === "choice") ? (
            <Fact big="választasz" small="vagy beírod a választ" />
          ) : (
            <Fact big="beírod" small="a választ, mint az érettségin" />
          )}
          <Fact big="a végén" small={whole ? "egyben kapod az eredményt, részenként is" : "látod az eredményt és a hibajelzőt"} />
        </ul>
        {guest && (
          <p className="mt-5 rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-700">{gt.guestNote}</p>
        )}
        {missingParts.length > 0 && (
          <p className="mt-5 rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted">
            {article(partLabel(missingParts[0]), true)} {missingParts.map(partLabel).join(" és ")} ehhez a próbatételhez hamarosan{" "}
            {missingParts.length > 1 ? "érkeznek" : "érkezik"} – most a meglévő részeket oldod meg egyben.
          </p>
        )}
        {flat.some(({ item }) => !item.kind) && (
        <details className="group mt-5 rounded-xl border border-line bg-white">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold text-navy-800">
            <span aria-hidden className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-current text-xs">?</span>
            Hogyan írd be a válaszokat? (képletek, törtek, gyökök)
            <span aria-hidden className="ml-auto text-muted transition group-open:rotate-180">▾</span>
          </summary>
          <div className="border-t border-line px-4 pt-3 pb-4">
            <AnswerGuide />
          </div>
        </details>
        )}
        {last && (
          <p className="mt-5 rounded-xl bg-navy-50 px-4 py-3 text-sm text-navy-800">
            Legutóbbi eredményed: <strong>{last.correct.filter(Boolean).length} / {last.correct.length}</strong> helyes
            ({new Date(last.date).toLocaleDateString("hu-HU")})
          </p>
        )}
        <button type="button" onClick={start} className="btn-primary mt-6 px-6 py-3 text-lg">
          {last ? "Újra megoldom" : whole ? "Teljes tétel indítása" : "Teszt indítása"}
        </button>
      </div>
    );
  }

  if (phase === "running") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-5"
      >
        {sections.map((section, si) => (
          <Fragment key={section.part}>
            {whole && <PartHeading part={section.part} count={section.items.length} />}
            {section.items.map((item, k) => {
              const i = offsets[si] + k;
              return (
                <Fragment key={item.id}>
                {item.intro && <IntroBlock text={item.intro} label={item.label} />}
                <section className="card p-5 sm:p-6" aria-labelledby={`${item.id}-title`}>
                  <div className="flex items-start gap-3 sm:gap-4">
                    <span
                      id={`${item.id}-title`}
                      className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full bg-navy-800 px-2 font-display text-sm font-semibold text-white sm:h-9 sm:min-w-9 sm:text-base"
                    >
                      {item.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-lg text-ink">
                        <MathText text={item.prompt} />
                      </p>
                      {item.hint && <TeacherHint text={item.hint} />}
                      <div className={`mt-4 ${item.kind === "proof" ? "max-w-2xl" : "max-w-xl"}`}>
                        {item.kind === "choice" ? (
                          <ChoiceInput
                            id={`answer-${item.id}`}
                            options={options[i] ?? []}
                            value={answers[i]}
                            onChange={(v) => {
                              setConfirmEmpty(false);
                              setAnswers((a) => a.map((x, k) => (k === i ? v : x)));
                            }}
                          />
                        ) : item.kind === "proof" ? (
                          <DerivationInput
                            id={`answer-${item.id}`}
                            value={answers[i]}
                            onChange={(v) => {
                              setConfirmEmpty(false);
                              setAnswers((a) => a.map((x, k) => (k === i ? v : x)));
                            }}
                          />
                        ) : (
                          <AnswerInput
                            id={`answer-${item.id}`}
                            value={answers[i]}
                            shape={answerShape(item.answers)}
                            onChange={(v) => {
                              setConfirmEmpty(false);
                              setAnswers((a) => a.map((x, k) => (k === i ? v : x)));
                            }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </section>
                </Fragment>
              );
            })}
          </Fragment>
        ))}

        <div className="card sticky bottom-2 flex flex-row items-center gap-3 p-3 sm:bottom-3 sm:p-4">
          <p className="min-w-0 flex-1 text-xs text-muted sm:text-sm">
            {empty === 0 ? "Minden feladatra válaszoltál." : `${flat.length - empty} / ${flat.length} feladatra válaszoltál.`}
            {confirmEmpty && (
              <strong className="mt-1 block text-bad-600">
                {empty} feladat üres. Ha így küldöd be, ezek hibásnak számítanak. Kattints újra a beküldéshez.
              </strong>
            )}
          </p>
          <button type="submit" className="btn-primary shrink-0 px-4 py-2.5 sm:px-6 sm:py-3">
            {confirmEmpty ? "Beküldöm így is" : (
              <>
                Beküldés<span className="hidden sm:inline"> és kiértékelés</span>
              </>
            )}
          </button>
        </div>
      </form>
    );
  }

  // done
  const r = result!;
  const score = r.correct.filter(Boolean).length;
  const isPending = (i: number) => flat[i].item.kind === "proof" && (r.assessed?.[i] ?? null) === null;
  const pending = flat.filter((_, i) => isPending(i)).length;
  const wrong = flat.filter((_, i) => !r.correct[i] && !isPending(i));
  const perPart = sections.map((s) => {
    const idx = flat.map((f, i) => (f.part === s.part ? i : -1)).filter((i) => i >= 0);
    return { part: s.part, total: idx.length, ok: idx.filter((i) => r.correct[i]).length };
  });
  const part1 = perPart.find((p) => p.part === 1);
  const ratio = flat.length ? score / flat.length : 0;

  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
        <ScoreRing score={score} total={flat.length} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl font-bold text-navy-800">
            {score === flat.length ? "Hibátlan! Gratulálunk!" : ratio >= 0.67 ? "Szép munka!" : "Van még mit gyakorolni – de pontosan tudod, mit."}
          </h2>
          <p className="mt-1 text-muted">
            {score} / {flat.length} helyes válasz
            {!whole && part1 && ` · ${part1.ok * PART1_POINTS_PER_ITEM} pont a ${part1.total * PART1_POINTS_PER_ITEM}-ból`}
          </p>
          {whole && (
            <ul className="mt-3 flex flex-wrap gap-2 text-sm">
              {perPart.map((p) => (
                <li key={p.part} className="rounded-lg bg-paper px-3 py-1.5">
                  <strong>{partLabel(p.part)}:</strong> {p.ok} / {p.total}
                  {p.part === 1 && ` · ${p.ok * PART1_POINTS_PER_ITEM} pont`}
                </li>
              ))}
            </ul>
          )}
          {pending > 0 && (
            <p className="mt-3 rounded-lg bg-gold-100/70 px-3 py-2 text-sm text-navy-800">
              {pending} levezetést még össze kell vetned a megoldással – lent, a feladatnál jelöld, sikerült-e. Utána számít bele a pontszámba.
            </p>
          )}
          <button type="button" onClick={start} className="btn-secondary mt-4">
            Újra megoldom
          </button>
        </div>
      </div>

      {guest && <GuestOffer texts={gt} />}

      {wrong.length > 0 && (
        <div className="rounded-2xl border border-gold-400/50 bg-gold-100/60 p-5">
          <h3 className="font-display text-lg font-semibold text-navy-800">Hibajelző</h3>
          <p className="text-sm text-navy-700">
            Ezeknél a feladatoknál érdemes visszanézni a témakört: {wrong.map((w) => itemName(w.part, w.item.label)).join(", ")}
          </p>
        </div>
      )}

      {sections.map((section, si) => (
        <Fragment key={section.part}>
          {whole && <PartHeading part={section.part} count={section.items.length} />}
          <ol className="space-y-4">
            {section.items.map((item, k) => {
              const i = offsets[si] + k;
              const ok = r.correct[i];
              const proof = item.kind === "proof";
              const waiting = isPending(i);
              const topic = topics[item.topicId];
              const given = r.answers[i]?.trim();
              const name = whole ? `${partLabel(section.part)} ${ordinalLabel(item.label)} feladat` : `${ordinalLabel(item.label)} feladat`;
              return (
                <Fragment key={item.id}>
                {item.intro && (
                  <li className="list-none">
                    <IntroBlock text={item.intro} label={item.label} />
                  </li>
                )}
                <li className={`card overflow-hidden border-l-4 ${waiting ? "border-l-gold-400" : ok ? "border-l-ok-600" : "border-l-bad-600"}`}>
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-semibold text-navy-800">{name}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${waiting ? "bg-gold-100 text-navy-800" : ok ? "bg-ok-50 text-ok-600" : "bg-bad-50 text-bad-600"}`}
                      >
                        {proof ? (waiting ? "Vesd össze a megoldással" : ok ? "Sikerült" : "Nem sikerült") : ok ? "Helyes" : given ? "Hibás" : "Nincs válasz"}
                      </span>
                      {topic && <span className="text-xs text-muted">Témakör: {topic.title}</span>}
                    </div>
                    <p className="mt-2 text-ink">
                      <MathText text={item.prompt} />
                    </p>
                    {item.hint && <TeacherHint text={item.hint} />}
                    {proof ? (
                      <ProofReview
                        derivation={given ?? ""}
                        solution={item.solution ?? ""}
                        verdict={r.assessed?.[i] ?? null}
                        onVerdict={(v) => assess(i, v)}
                      />
                    ) : (
                    <>
                    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      <div className="rounded-lg bg-paper px-3 py-2">
                        <dt className="text-muted">Válaszod</dt>
                        <dd className={`text-base ${given?.startsWith("$") || item.kind === "choice" ? "" : "font-mono"} ${ok ? "text-ok-600" : "text-bad-600"}`}>
                          {given ? given.startsWith("$") || item.kind === "choice" ? <MathText text={given} /> : given : "—"}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-paper px-3 py-2">
                        <dt className="text-muted">Helyes válasz</dt>
                        <dd className="text-base text-ink">
                          <MathText text={item.answers[0]} large />
                        </dd>
                      </div>
                    </dl>
                    <SolutionReveal solution={item.solution} />
                    </>
                    )}
                    {!guest && item.videoUrl && <VideoReveal id={`megoldovideo-${item.id}`} src={item.videoUrl} />}

                    {!ok && !waiting && topic && (
                      <div className="mt-4 rounded-xl bg-navy-50 p-4">
                        <p className="font-semibold text-navy-800">
                          {whole
                            ? `Elhibáztad ${article(partLabel(section.part))} ${partLabel(section.part)} ${ordinalLabel(item.label)} feladatát, ezért nézd meg:`
                            : `Elhibáztad ${article(item.label)} ${ordinalLabel(item.label)} feladatot, ezért nézd meg:`}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {!guest && item.videoUrl && (
                            <button type="button" onClick={() => openVideo(`megoldovideo-${item.id}`)} className="btn-secondary px-3 py-2 text-sm">
                              <Icon name="video" size={16} /> a feladat megoldóvideóját
                            </button>
                          )}
                          {topic.hasVideo && (
                            <Link href={`/temakorok/${topic.id}#video`} className="btn-secondary px-3 py-2 text-sm">
                              <Icon name="video" size={16} /> a témakör videóját
                            </Link>
                          )}
                          <Link href={`/temakorok/${topic.id}#gyakorlo`} className="btn-secondary px-3 py-2 text-sm">
                            <Icon name="pencil" size={16} /> a gyakorló feladatokat
                          </Link>
                          <Link href={topic.quizHref ?? `/temakorok/${topic.id}`} className="btn-secondary px-3 py-2 text-sm">
                            <Icon name="check" size={16} /> ellenőrizd magad a kvízzel
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                </li>
                </Fragment>
              );
            })}
          </ol>
        </Fragment>
      ))}
    </div>
  );
}

/** A proof after submitting: the student's derivation next to the solution, and their own verdict. */
function ProofReview({
  derivation,
  solution,
  verdict,
  onVerdict,
}: {
  derivation: string;
  solution: string;
  verdict: boolean | null;
  onVerdict: (ok: boolean) => void;
}) {
  const lines = derivation.split("\n").filter((l) => l.trim());
  return (
    <div className="mt-3 space-y-3">
      <div className="grid gap-3 text-sm md:grid-cols-2">
        <div className="rounded-lg bg-paper px-3 py-2">
          <p className="text-muted">A levezetésed</p>
          {lines.length ? (
            <div className="mt-1 space-y-1 text-base text-ink">
              {lines.map((l, k) => (
                <LatexLine key={k} line={l} />
              ))}
            </div>
          ) : (
            <p className="mt-1 text-base">—</p>
          )}
        </div>
        <div className="rounded-lg bg-paper px-3 py-2">
          <p className="text-muted">Megoldás</p>
          <div className="mt-1 text-base text-ink">
            <MathText text={solution} />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-navy-50 px-4 py-3">
        <span className="mr-1 font-semibold text-navy-800">Vesd össze a megoldással. Sikerült?</span>
        <button
          type="button"
          aria-pressed={verdict === true}
          onClick={() => onVerdict(true)}
          className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${verdict === true ? "border-ok-600 bg-ok-600 text-white" : "border-ok-600 text-ok-600 hover:bg-ok-50"}`}
        >
          ✓ Sikerült
        </button>
        <button
          type="button"
          aria-pressed={verdict === false}
          onClick={() => onVerdict(false)}
          className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${verdict === false ? "border-bad-600 bg-bad-600 text-white" : "border-bad-600 text-bad-600 hover:bg-bad-50"}`}
        >
          ✗ Nem sikerült
        </button>
      </div>
    </div>
  );
}

/** One typed line of a derivation, rendered like the live preview. */
function LatexLine({ line }: { line: string }) {
  return <div dangerouslySetInnerHTML={{ __html: katex.renderToString(`\\displaystyle ${typedToLatex(line)}`, { throwOnError: false, strict: "ignore" }) }} />;
}

/** The shared text of sub-items a), b), c) (parts II–III), shown once above them. */
function IntroBlock({ text, label }: { text: string; label: string }) {
  const group = /^(\d+)\./.exec(label)?.[1];
  return (
    <div className="rounded-2xl border border-navy-100 bg-navy-50/60 px-5 py-4 sm:px-6">
      {group && <p className="font-display text-sm font-semibold text-navy-800">{group}. feladat</p>}
      <p className="mt-1 text-lg text-ink">
        <MathText text={text} />
      </p>
    </div>
  );
}

function PartHeading({ part, count }: { part: ExamPart; count: number }) {
  return (
    <h3 className="flex items-baseline gap-3 border-b border-line pt-4 pb-2 font-display text-xl font-bold text-navy-800">
      {partLabel(part)}
      <span className="text-sm font-normal text-muted">{count} feladat</span>
    </h3>
  );
}

function Fact({ big, small }: { big: string; small: string }) {
  return (
    <li className="rounded-xl bg-paper px-4 py-3">
      <span className="block font-display text-xl font-bold text-navy-800">{big}</span>
      <span className="text-sm">{small}</span>
    </li>
  );
}

function ScoreRing({ score, total }: { score: number; total: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const frac = total ? score / total : 0;
  return (
    <svg width="112" height="112" viewBox="0 0 112 112" role="img" aria-label={`${score} / ${total} helyes`} className="shrink-0">
      <circle cx="56" cy="56" r={r} fill="none" stroke="var(--color-navy-100)" strokeWidth="12" />
      <circle
        cx="56"
        cy="56"
        r={r}
        fill="none"
        stroke={frac >= 0.67 ? "var(--color-ok-600)" : frac >= 0.34 ? "var(--color-gold-400)" : "var(--color-bad-600)"}
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={`${c * frac} ${c}`}
        transform="rotate(-90 56 56)"
      />
      <text x="56" y="62" textAnchor="middle" className="fill-navy-800 font-display text-2xl font-bold">
        {score}/{total}
      </text>
    </svg>
  );
}

/** After the free sample: what registering gives (free), with a way back to this test. */
function GuestOffer({ texts }: { texts: SiteTexts["test"] }) {
  const back = `?vissza=${encodeURIComponent(usePathname())}`;
  return (
    <div className="rounded-2xl bg-navy-800 p-6 text-white sm:p-8">
      <h3 className="font-display text-xl font-bold sm:text-2xl">{texts.offerTitle}</h3>
      <p className="mt-2 max-w-2xl text-navy-100">{texts.offerLead}</p>
      <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        {texts.offerItems.map(({ text: t }) => (
          <li key={t} className="flex gap-2">
            <span aria-hidden className="text-gold-400">✓</span>
            {t}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={`/regisztracio${back}`} className="btn-primary bg-gold-400 px-6 py-3 text-navy-900 hover:bg-gold-100">
          {texts.offerRegister}
        </Link>
        <Link href={`/belepes${back}`} className="btn-secondary border-white/40 bg-transparent px-6 py-3 text-white hover:bg-white/10">
          {texts.offerLogin}
        </Link>
      </div>
    </div>
  );
}
