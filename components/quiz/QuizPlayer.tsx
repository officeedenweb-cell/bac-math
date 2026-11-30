"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { MathText } from "@/components/MathText";
import { TeacherHint } from "@/components/TeacherHint";
import { SolutionReveal } from "@/components/SolutionReveal";
import { useUser } from "@/lib/auth/client";
import type { Quiz } from "@/lib/content/types";
import { saveQuizResult, shuffle, useStored, type QuizResult } from "@/lib/progress";
import { sendQuizAttempt } from "@/lib/results/client";

interface Option {
  text: string;
  correct: boolean;
}
interface Round {
  questions: { id: string; prompt: string; hint?: string; solution?: string; options: Option[] }[];
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

const makeRound = (quiz: Quiz): Round => ({
  questions: quiz.questions.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    hint: q.hint,
    solution: q.solution,
    options: shuffle([{ text: q.correct, correct: true }, ...q.distractors.map((d) => ({ text: d, correct: false }))]),
  })),
});

/**
 * Multiple-choice quiz. Options are shuffled every time the quiz starts. Every question must be
 * answered (skipped ones come back); each answer is graded on the spot, with a running count,
 * and the summary comes at the end.
 */
export function QuizPlayer({
  quiz,
  topicHref,
  backLabel = "Vissza a témakörhöz",
  autoStart = false,
  tags,
  extraActions,
}: {
  quiz: Quiz;
  topicHref: string;
  backLabel?: string;
  /** Skip the start screen (only when mounted after a click, e.g. the mixed practice). */
  autoStart?: boolean;
  /** Small label above each question, e.g. its topic in a mixed quiz. */
  tags?: Record<string, string>;
  extraActions?: ReactNode;
}) {
  const user = useUser();
  const last = useStored<QuizResult>(user?.id, "quiz", quiz.id);
  // Shuffling happens on click (never during server render), so server and client markup always match.
  const [round, setRound] = useState<Round | null>(() => (autoStart ? makeRound(quiz) : null));
  const [current, setCurrent] = useState(0);
  const [picked, setPicked] = useState<(number | null)[]>(() => quiz.questions.map(() => null));
  // An answer is locked (and graded on screen) when the student moves on with it chosen.
  const [locked, setLocked] = useState<boolean[]>(() => quiz.questions.map(() => false));
  // Questions passed without an answer – they come back until every one is answered.
  const [skipped, setSkipped] = useState<boolean[]>(() => quiz.questions.map(() => false));
  const [done, setDone] = useState(false);
  // Set when a round starts (on click, or at mount for autoStart).
  const [startedAt, setStartedAt] = useState<string | null>(() => (autoStart ? new Date().toISOString() : null));

  function start() {
    setRound(makeRound(quiz));
    setStartedAt(new Date().toISOString());
    setPicked(quiz.questions.map(() => null));
    setLocked(quiz.questions.map(() => false));
    setSkipped(quiz.questions.map(() => false));
    setCurrent(0);
    setDone(false);
  }

  function finish() {
    if (!round) return;
    const score = round.questions.filter((q, i) => picked[i] !== null && q.options[picked[i]!].correct).length;
    saveQuizResult(user?.id, { quizId: quiz.id, date: new Date().toISOString(), score, total: round.questions.length });
    if (user) {
      sendQuizAttempt({
        quizId: quiz.id,
        answers: round.questions.map((q, i) => ({ id: q.id, chosen: picked[i] === null ? null : q.options[picked[i]!].text })),
        startedAt: startedAt ?? undefined,
      });
    }
    setDone(true);
    window.scrollTo({ top: 0 });
  }

  /** The next question (after `from`, wrapping around) that is not answered yet, or null. */
  function nextOpen(from: number, lockedNow = locked): number | null {
    const n = lockedNow.length;
    for (let step = 1; step <= n; step++) {
      const i = (from + step) % n;
      if (i !== from && !lockedNow[i]) return i;
    }
    return null;
  }

  /**
   * The one button: with an answer chosen it locks and grades it on the spot; after that it moves on.
   * Without an answer it skips ahead – the question comes back later. When all are answered: results.
   */
  function next() {
    if (!locked[current] && picked[current] !== null) {
      setLocked((l) => l.map((x, i) => (i === current ? true : x)));
      return;
    }
    if (!locked[current]) setSkipped((sk) => sk.map((x, i) => (i === current ? true : x)));
    const to = nextOpen(current);
    if (to === null) {
      if (locked[current]) finish();
      return;
    }
    setCurrent(to);
  }

  if (!round) {
    return (
      <div className="card p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold text-navy-800">{quiz.title} – kvíz</h2>
        <p className="mt-2 text-muted">
          {quiz.questions.length} kérdés, mindegyiknél 4 válaszlehetőség, amelyek közül egy helyes. Minden válasz után azonnal látod, eltaláltad-e.
          Egy kérdést átugorhatsz, de a végén visszakapod – minden kérdésre válaszolni kell. A válaszok sorrendje minden indításkor változik.
        </p>
        {last && (
          <p className="mt-5 rounded-xl bg-navy-50 px-4 py-3 text-sm text-navy-800">
            Legutóbbi eredményed: <strong>{last.score} / {last.total}</strong> ({new Date(last.date).toLocaleDateString("hu-HU")})
          </p>
        )}
        <button type="button" onClick={start} className="btn-primary mt-6 px-6 py-3 text-lg">
          {last ? "Újra kitöltöm" : "Kvíz indítása"}
        </button>
      </div>
    );
  }

  if (done) {
    const score = round.questions.filter((q, i) => picked[i] !== null && q.options[picked[i]!].correct).length;
    return (
      <div className="space-y-5">
        <div className="card p-6 sm:p-8">
          <p className="eyebrow">Eredmény</p>
          <p className="mt-1 font-display text-4xl font-bold text-navy-800">
            {score} / {round.questions.length}
          </p>
          <p className="mt-1 font-semibold">
            <span className="text-ok-600">✓ {score} helyes</span>
            <span className="ml-3 text-bad-600">✗ {round.questions.length - score} hibás</span>
          </p>
          <p className="mt-1 text-muted">
            {score === round.questions.length
              ? "Hibátlan! Ezt a témakört már tudod."
              : "Nézd át a hibás kérdéseket, majd próbáld újra – a válaszok sorrendje más lesz."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={start} className="btn-primary">Újra kitöltöm</button>
            {extraActions}
            <Link href={topicHref} className="btn-secondary">{backLabel}</Link>
          </div>
        </div>
        <ol className="space-y-3">
          {round.questions.map((q, i) => {
            const choice = picked[i];
            const ok = choice !== null && q.options[choice].correct;
            const correct = q.options.find((o) => o.correct)!;
            return (
              <li key={q.id} className={`card border-l-4 p-5 ${ok ? "border-l-ok-600" : "border-l-bad-600"}`}>
                <p className="text-sm font-semibold text-muted">
                  {i + 1}. kérdés · {ok ? "Helyes" : choice === null ? "Nincs válasz" : "Hibás"}
                  {tags?.[q.id] && <span className="ml-2 rounded-full bg-navy-50 px-2 py-0.5 text-xs text-navy-700">{tags[q.id]}</span>}
                </p>
                <p className="mt-1 text-ink"><MathText text={q.prompt} /></p>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <p className="rounded-lg bg-paper px-3 py-2">
                    <span className="block text-muted">Válaszod</span>
                    <span className={ok ? "text-ok-600" : "text-bad-600"}>{choice === null ? "—" : <MathText text={q.options[choice].text} large />}</span>
                  </p>
                  <p className="rounded-lg bg-paper px-3 py-2">
                    <span className="block text-muted">Helyes válasz</span>
                    <MathText text={correct.text} large />
                  </p>
                </div>
                <SolutionReveal solution={q.solution} />
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  const q = round.questions[current];
  const total = round.questions.length;
  const isLocked = locked[current];
  const choice = picked[current];
  const lockedCount = locked.filter(Boolean).length;
  const correctCount = round.questions.filter((x, i) => locked[i] && x.options[picked[i]!].correct).length;
  const wrongCount = lockedCount - correctCount;
  const otherOpen = nextOpen(current) !== null;
  const isRight = isLocked && choice !== null && q.options[choice].correct;

  return (
    <div className="card p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>
          {current + 1}. kérdés / {total}
          {tags?.[q.id] && <span className="ml-2 rounded-full bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy-700">{tags[q.id]}</span>}
        </span>
        <span className="flex items-center gap-3 font-semibold">
          <span className="text-ok-600">✓ {correctCount} helyes</span>
          <span className="text-bad-600">✗ {wrongCount} hibás</span>
          <span className="font-normal">{total - lockedCount} hátra</span>
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-50" aria-hidden>
        <div className="h-full rounded-full bg-teal-500 transition-all" style={{ width: `${(lockedCount / total) * 100}%` }} />
      </div>
      {skipped[current] && !isLocked && (
        <p className="mt-4 w-fit rounded-full bg-gold-100 px-3 py-1 text-sm font-semibold text-gold-600">Ezt korábban kihagytad – most válaszolj rá.</p>
      )}

      <fieldset className="mt-6" disabled={isLocked}>
        <legend className="text-xl text-ink">
          <MathText text={q.prompt} />
        </legend>
        {q.hint && <TeacherHint text={q.hint} />}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {q.options.map((o, k) => {
            const selected = choice === k;
            // After the answer is locked: the correct option turns green, a wrong choice red.
            const state = !isLocked ? (selected ? "selected" : "idle") : o.correct ? "right" : selected ? "wrong" : "dim";
            return (
              <label
                key={k}
                className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 transition ${
                  {
                    idle: "cursor-pointer border-line hover:border-navy-200",
                    selected: "cursor-pointer border-teal-500 bg-teal-50",
                    right: "border-ok-600 bg-ok-50",
                    wrong: "border-bad-600 bg-bad-50",
                    dim: "border-line opacity-60",
                  }[state]
                }`}
              >
                <input
                  type="radio"
                  name={q.id}
                  checked={selected}
                  onChange={() => setPicked((p) => p.map((x, j) => (j === current ? k : x)))}
                  className="sr-only"
                />
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    {
                      idle: "bg-navy-50 text-navy-700",
                      selected: "bg-teal-600 text-white",
                      right: "bg-ok-600 text-white",
                      wrong: "bg-bad-600 text-white",
                      dim: "bg-navy-50 text-navy-700",
                    }[state]
                  }`}
                >
                  {state === "right" ? "✓" : state === "wrong" ? "✗" : LETTERS[k]}
                </span>
                <span className="text-lg">
                  <MathText text={o.text} large />
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {isLocked && (
        <div className={`mt-5 rounded-xl px-4 py-3 ${isRight ? "bg-ok-50 text-ok-600" : "bg-bad-50 text-bad-600"}`}>
          <p className="font-semibold">{isRight ? "✓ Helyes válasz!" : "✗ Nem ez a helyes válasz."}</p>
          {!isRight && (
            <p className="mt-1 text-sm text-ink">
              A helyes válasz: <MathText text={q.options.find((o) => o.correct)!.text} />
            </p>
          )}
        </div>
      )}
      {isLocked && <SolutionReveal solution={q.solution} />}

      <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
        {!isLocked && choice === null && (
          <p className="mr-auto text-sm text-muted">
            {otherOpen ? "Ha most kihagyod, a végén visszakapod." : "Ez az utolsó megválaszolatlan kérdés – válassz egy választ."}
          </p>
        )}
        <button type="button" onClick={next} disabled={!isLocked && choice === null && !otherOpen} className="btn-primary disabled:opacity-40">
          {isLocked ? (otherOpen ? "Tovább →" : "Eredmény megtekintése") : choice === null ? "Következő →" : "Válasz ellenőrzése"}
        </button>
      </div>
    </div>
  );
}
