"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { useViewer } from "@/lib/auth/client";
import { deckStats, type DeckProgress } from "@/lib/flashcards";

export interface DeckSummary {
  id: string;
  slug: string;
  title: string;
  description?: string;
  cardIds: string[];
  locked: boolean;
  draft: boolean;
}

/** The decks of one category, with the logged-in student's latest result ("Legutóbb 4 / 6"). */
export function DeckGrid({ groups }: { groups: { title: string; decks: DeckSummary[] }[] }) {
  const viewer = useViewer();
  const [progress, setProgress] = useState<Record<string, DeckProgress> | null>(null);

  useEffect(() => {
    if (!viewer) return;
    let cancelled = false;
    fetch("/api/flashcards/progress", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : {}))
      .then((p) => !cancelled && setProgress(p as Record<string, DeckProgress>))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [viewer]);

  return (
    <div className="space-y-10">
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="font-display text-xl font-bold text-navy-800">{g.title}</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {g.decks.map((d) => {
              const s = deckStats(d.cardIds, progress?.[d.id] ?? {});
              const started = s.seen > 0;
              return (
                <li key={d.id}>
                  <Link href={`/kepletkartyak/${d.slug}`} className="card group flex h-full flex-col p-5 transition hover:border-teal-500 hover:shadow-md">
                    <div className="flex items-start gap-2">
                      <h3 className="font-display text-lg font-semibold text-navy-800 group-hover:text-teal-700">{d.title}</h3>
                      {d.draft && <span className="ml-auto shrink-0 rounded-full bg-gold-100 px-2 py-0.5 text-xs font-semibold text-navy-800">Vázlat</span>}
                      {!d.draft && d.locked && (
                        <span className="ml-auto shrink-0 text-muted" title="Teljes csomag">
                          <Icon name="lock" size={18} />
                        </span>
                      )}
                    </div>
                    {d.description && <p className="mt-1 text-sm text-muted">{d.description}</p>}
                    <p className="mt-3 flex-1 text-sm text-muted">{d.cardIds.length} kártya</p>
                    {started && !d.locked ? (
                      <>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-navy-50" aria-hidden>
                          <div className="h-full rounded-full bg-teal-500" style={{ width: `${s.total ? (s.known / s.total) * 100 : 0}%` }} />
                        </div>
                        <p className="mt-1.5 text-xs text-muted">
                          Legutóbb <strong className="text-navy-800">{s.known} / {s.total}</strong> kártyát tudtál
                        </p>
                      </>
                    ) : (
                      <span className="mt-3 text-sm font-semibold text-teal-700">{d.locked ? "Teljes csomag" : "Kezdés →"}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
