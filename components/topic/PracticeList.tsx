"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { MathText } from "@/components/MathText";
import { TeacherHint } from "@/components/TeacherHint";
import type { PracticeItem } from "@/lib/content/types";
import { shuffle } from "@/lib/progress";

// One shuffle seed per page load. The server render (and hydration) keep the
// original order; the client then re-renders shuffled — no effect needed.
let seed = 0;
const subscribeNoop = () => () => {};
const clientSeed = () => (seed ||= Date.now());
const useShuffleSeed = () => useSyncExternalStore(subscribeNoop, clientSeed, () => 0);

/** Practice exercises: shown as a list; where the teacher gave the result and/or the derivation, they open on click. Order is shuffled per visit. */
export function PracticeList({
  items,
  meta,
}: {
  items: PracticeItem[];
  /** Per item (mixed practice): its topic label. */
  meta?: Record<string, { tag: string }>;
}) {
  const s = useShuffleSeed();
  const ordered = useMemo(() => (s ? shuffle(items) : items), [s, items]);
  const [open, setOpen] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <ol className="space-y-3">
      {ordered.map((item, i) => {
        const isOpen = open.has(item.id);
        const hasSolution = !!(item.answer || item.solution);
        return (
          <li key={item.id} className="card p-4 sm:p-5">
            <div className="flex gap-4">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-50 text-sm font-bold text-teal-700">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                {meta?.[item.id] && (
                  <p className="mb-1 w-fit rounded-full bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy-700">{meta[item.id].tag}</p>
                )}
                <p className="text-ink">
                  <MathText text={item.prompt} />
                </p>
                {item.hint && <TeacherHint text={item.hint} />}
                {/* Only exercises with a solution from the teacher can be opened – and only on click. */}
                {hasSolution && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggle(item.id)}
                      aria-expanded={isOpen}
                      aria-controls={`sol-${item.id}`}
                      className="btn-ghost mt-2 -ml-2.5"
                    >
                      {isOpen ? "Megoldás elrejtése" : "Megoldás megmutatása"}
                    </button>
                    {isOpen && (
                      <div id={`sol-${item.id}`} className="mt-2 rounded-xl bg-paper p-4">
                        {item.answer && (
                          <p>
                            <span className="text-sm font-semibold text-muted">Eredmény: </span>
                            <span className="font-semibold text-navy-800">
                              <MathText text={item.answer} />
                            </span>
                          </p>
                        )}
                        {item.solution && (
                          <div className={item.answer ? "mt-3 border-t border-line pt-3" : ""}>
                            <p className="text-sm font-semibold text-muted">Levezetés</p>
                            <p className="mt-1 text-ink">
                              <MathText text={item.solution} />
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
