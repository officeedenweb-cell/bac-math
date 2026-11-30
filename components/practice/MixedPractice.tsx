"use client";
import { useState } from "react";
import { QuizPlayer } from "@/components/quiz/QuizPlayer";
import { PracticeList } from "@/components/topic/PracticeList";
import type { MCQuestion, PracticeItem } from "@/lib/content/types";
import { shuffle } from "@/lib/progress";
import { Icon } from "@/components/Icon";

export interface MixedTopic {
  id: string;
  /** "II. rész · Mátrixok és determinánsok". */
  place: string;
  title: string;
  tag: string;
  quizHref: string | null;
  questions: MCQuestion[];
  practice: PracticeItem[];
  /** Content of the topic the student has no access to (only counted, never sent). */
  lockedQuestions: number;
  lockedPractice: number;
}

type Mode = "kviz" | "gyakorlo";
const COUNTS = [5, 10, 15, 20];

/**
 * Picks `count` items spread evenly over the chosen topics: each topic is
 * shuffled, then the topics take turns giving one item, and the result is
 * shuffled again. So 10 questions from 2 topics are 5 + 5, not 9 + 1.
 */
function pickBalanced<T>(groups: T[][], count: number): T[] {
  const queues = groups.map((g) => shuffle(g)).filter((g) => g.length);
  const out: T[] = [];
  while (out.length < count && queues.some((q) => q.length)) {
    for (const q of shuffle(queues)) {
      if (out.length >= count) break;
      const next = q.shift();
      if (next !== undefined) out.push(next);
    }
  }
  return shuffle(out);
}

export function MixedPractice({ topics }: { topics: MixedTopic[] }) {
  const [mode, setMode] = useState<Mode>("kviz");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(topics.map((t) => t.id)));
  const [count, setCount] = useState<number | "all">(10);
  const [round, setRound] = useState<{ n: number; mode: Mode; quiz: MCQuestion[]; practice: PracticeItem[] } | null>(null);

  const sizeOf = (t: MixedTopic) => (mode === "kviz" ? t.questions.length : t.practice.length);
  const lockedOf = (t: MixedTopic) => (mode === "kviz" ? t.lockedQuestions : t.lockedPractice);
  const chosen = topics.filter((t) => selected.has(t.id) && sizeOf(t) > 0);
  const available = chosen.reduce((n, t) => n + sizeOf(t), 0);
  const wanted = count === "all" ? available : Math.min(count, available);
  const noun = mode === "kviz" ? "kérdés" : "feladat";
  const nounAcc = mode === "kviz" ? "kérdést" : "feladatot";

  // Topic label and quiz link for every item, so mixed results show where each item comes from.
  const tagById: Record<string, string> = {};
  const metaById: Record<string, { tag: string; quizHref: string | null }> = {};
  for (const t of topics) {
    for (const q of t.questions) tagById[q.id] = t.tag;
    for (const p of t.practice) metaById[p.id] = { tag: t.tag, quizHref: t.quizHref };
  }

  function draw() {
    const items =
      mode === "kviz"
        ? { quiz: pickBalanced(chosen.map((t) => t.questions), wanted), practice: [] }
        : { quiz: [], practice: pickBalanced(chosen.map((t) => t.practice), wanted) };
    setRound((r) => ({ n: (r?.n ?? 0) + 1, mode, ...items }));
    window.scrollTo({ top: 0 });
  }

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (round) {
    const again = (
      <button type="button" onClick={draw} className="btn-primary">
        Új véletlen sorozat
      </button>
    );
    const settings = (
      <button type="button" onClick={() => setRound(null)} className="btn-secondary">
        Beállítások módosítása
      </button>
    );
    const summary = `${round.mode === "kviz" ? round.quiz.length : round.practice.length} ${noun} · ${chosen.length === topics.filter((t) => sizeOf(t) > 0).length ? "minden témakörből" : `${chosen.length} témakörből`}`;
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setRound(null)} className="text-sm font-semibold text-teal-700 hover:underline">
            ← Beállítások
          </button>
          <span className="text-sm text-muted">{summary}</span>
        </div>
        {round.mode === "kviz" ? (
          <QuizPlayer
            key={round.n}
            quiz={{ id: "vegyes-kviz", topicId: "", title: "Vegyes kvíz", access: "free", questions: round.quiz }}
            topicHref="/temakorok"
            backLabel="Témakörök"
            autoStart
            tags={tagById}
            extraActions={
              <>
                {again}
                {settings}
              </>
            }
          />
        ) : (
          <>
            <PracticeList key={round.n} items={round.practice} meta={metaById} />
            <div className="flex flex-wrap gap-3">
              {again}
              {settings}
            </div>
          </>
        )}
      </div>
    );
  }

  const withContent = topics.filter((t) => sizeOf(t) > 0 || lockedOf(t) > 0);

  return (
    <div className="card space-y-8 p-6 sm:p-8">
      <section>
        <h2 className="font-display text-lg font-bold text-navy-800">1. Mit gyakorolsz?</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Feladattípus">
          {(
            [
              ["kviz", "Kvízkérdések", "4 válaszlehetőség, egy helyes – a végén látod az eredményt."],
              ["gyakorlo", "Gyakorló feladatok", "Megoldod a füzetedben, a megoldást kattintásra nézed meg."],
            ] as const
          ).map(([value, label, text]) => (
            <label
              key={value}
              className={`flex cursor-pointer gap-3 rounded-xl border-2 p-4 transition ${
                mode === value ? "border-teal-500 bg-teal-50" : "border-line hover:border-navy-200"
              }`}
            >
              <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} className="mt-1 accent-teal-600" />
              <span>
                <span className="block font-semibold text-navy-800">{label}</span>
                <span className="block text-sm text-muted">{text}</span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h2 className="font-display text-lg font-bold text-navy-800">2. Melyik témakörökből?</h2>
          <button type="button" onClick={() => setSelected(new Set(topics.map((t) => t.id)))} className="text-sm font-semibold text-teal-700 hover:underline">
            Mind
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="text-sm font-semibold text-teal-700 hover:underline">
            Egyik sem
          </button>
        </div>
        {withContent.length === 0 ? (
          <p className="mt-3 text-muted">Ehhez a típushoz még nincs feltöltött tartalom.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {withContent.map((t) => {
              const size = sizeOf(t);
              const locked = lockedOf(t);
              return (
                <li key={t.id}>
                  <label
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                      size ? "cursor-pointer border-line hover:border-navy-200" : "border-dashed border-line opacity-60"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={size > 0 && selected.has(t.id)}
                      disabled={!size}
                      onChange={() => toggle(t.id)}
                      className="h-4 w-4 accent-teal-600"
                    />
                    <span className="min-w-0 flex-1 text-ink">
                      {t.title}
                      {t.place && <span className="block text-xs text-muted">{t.place}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-muted">
                      {size > 0 && `${size} ${noun}`}
                      {locked > 0 && (
                        <span title="Ehhez még nincs hozzáférésed" className="inline-flex items-center gap-0.5">
                          {size > 0 ? " · " : ""}
                          <Icon name="lock" size={13} /> {locked}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-display text-lg font-bold text-navy-800">3. Hány {nounAcc} kérsz?</h2>
        <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Darabszám">
          {[...COUNTS, "all" as const].map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={count === c}
              onClick={() => setCount(c)}
              className={`min-w-14 rounded-full border-2 px-4 py-1.5 font-semibold transition ${
                count === c ? "border-teal-500 bg-teal-50 text-teal-700" : "border-line text-navy-800 hover:border-navy-200"
              }`}
            >
              {c === "all" ? `Mind (${available})` : c}
            </button>
          ))}
        </div>
        {count !== "all" && count > available && available > 0 && (
          <p className="mt-2 text-sm text-muted">
            A kiválasztott témakörökben csak {available} {noun} van, ezért mindet megkapod.
          </p>
        )}
      </section>

      <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center">
        <p className="text-sm text-muted">
          {wanted > 0
            ? `${wanted} ${noun} ${chosen.length} témakörből, véletlen sorrendben – egyenletesen elosztva a témakörök között.`
            : "Válassz legalább egy témakört."}
        </p>
        <button type="button" onClick={draw} disabled={wanted === 0} className="btn-primary px-6 py-3 text-lg disabled:opacity-40 sm:ml-auto">
          Indítás
        </button>
      </div>
    </div>
  );
}
