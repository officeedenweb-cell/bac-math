"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import type { TopicGroup } from "@/lib/content/types";

export interface BrowserTopic {
  id: string;
  title: string;
  number?: number;
  groupId?: string;
  hasVideo: boolean;
  practiceCount: number;
  quizLabel: string | null;
  premium: boolean;
}

const PARTS = [1, 2, 3] as const;
const ROMAN = ["I", "II", "III"];
const fold = (s: string) =>
  s
    .toLocaleLowerCase("hu")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/**
 * The topics as a tree: exam part → group (big category) → topics numbered 1…n,
 * with filters (part, group, search) kept in the URL, so the menu can link straight
 * to a group (/temakorok?resz=2#csoport-matrixok-es-determinansok).
 */
export function TopicBrowser({ groups, topics }: { groups: TopicGroup[]; topics: BrowserTopic[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const part = Number(params.get("resz")) || 0;
  const group = params.get("csoport") ?? "";
  const query = params.get("q") ?? "";

  function set(next: Record<string, string>) {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    const qs = p.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // Coming from the menu: scroll to the chosen group.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, []);

  const q = fold(query.trim());
  const visible = useMemo(
    () => topics.filter((t) => (!group || t.groupId === group) && (!q || fold(t.title).includes(q))),
    [topics, group, q],
  );
  const shownGroups = groups.filter((g) => (!part || g.part === part) && (!group || g.id === group));
  const ungrouped = visible.filter((t) => !t.groupId);
  const filtered = !!(part || group || q);
  const count = shownGroups.reduce((n, g) => n + visible.filter((t) => t.groupId === g.id).length, 0) + (part || group ? 0 : ungrouped.length);

  return (
    <div>
      <div className="card mb-6 flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Érettségi rész">
          {[0, ...PARTS].map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={part === p}
              onClick={() => set({ resz: p ? String(p) : "", csoport: "" })}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                part === p ? "bg-navy-800 text-white" : "bg-navy-50 text-navy-800 hover:bg-navy-100"
              }`}
            >
              {p ? `${ROMAN[p - 1]}. rész` : "Mind"}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-muted lg:ml-2">
          Csoport
          <select
            value={group}
            onChange={(e) => set({ csoport: e.target.value })}
            className="input w-auto py-1.5 text-sm text-ink"
          >
            <option value="">Mind</option>
            {groups
              .filter((g) => !part || g.part === part)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {part ? "" : `${ROMAN[g.part - 1]}. · `}
                  {g.title}
                </option>
              ))}
          </select>
        </label>
        <input
          type="search"
          value={query}
          onChange={(e) => set({ q: e.target.value })}
          placeholder="Keresés a témakörök között…"
          aria-label="Keresés a témakörök között"
          className="input py-1.5 text-sm lg:ml-auto lg:max-w-64"
        />
        {filtered && (
          <button type="button" onClick={() => set({ resz: "", csoport: "", q: "" })} className="text-sm font-semibold text-teal-700 hover:underline">
            Szűrők törlése ✕
          </button>
        )}
      </div>

      {filtered && count === 0 && <p className="text-muted">Nincs ilyen témakör.</p>}

      {PARTS.filter((p) => shownGroups.some((g) => g.part === p)).map((p) => {
        const partGroups = shownGroups.filter((g) => g.part === p && (!q || visible.some((t) => t.groupId === g.id)));
        if (!partGroups.length) return null;
        return (
          <section key={p} className="mb-10" aria-labelledby={`resz-${p}`}>
            <h2 id={`resz-${p}`} className="mb-4 font-display text-2xl font-bold text-navy-800">
              {ROMAN[p - 1]}. rész
            </h2>
            <div className="space-y-8">
              {partGroups.map((g) => {
                const list = visible.filter((t) => t.groupId === g.id);
                return (
                  <div key={g.id} id={`csoport-${g.id}`} className="scroll-mt-24">
                    <h3 className="mb-3 flex items-baseline gap-2 font-display text-lg font-semibold text-navy-800">
                      {g.title}
                      <span className="text-sm font-normal text-muted">{list.length ? `${list.length} témakör` : "hamarosan"}</span>
                    </h3>
                    {list.length > 0 && <TopicGrid topics={list} />}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {!part && !group && ungrouped.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-4 font-display text-2xl font-bold text-navy-800">Egyéb témakörök</h2>
          <TopicGrid topics={ungrouped} />
        </section>
      )}
    </div>
  );
}

function TopicGrid({ topics }: { topics: BrowserTopic[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {topics.map((t) => (
        <li key={t.id}>
          <Link href={`/temakorok/${t.id}`} className="card group flex h-full items-start gap-3 p-5 transition hover:border-teal-500 hover:shadow-md">
            <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full bg-navy-800 font-display text-sm font-semibold text-white">
              {t.number}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg leading-snug font-semibold text-navy-800 group-hover:text-teal-700">{t.title}</span>
              <span className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-navy-700">
                {t.hasVideo && <Chip>▶ videó</Chip>}
                {t.practiceCount > 0 && <Chip>{t.practiceCount} gyakorló feladat</Chip>}
                {t.quizLabel && <Chip>{t.quizLabel}</Chip>}
                {t.premium && <Chip gold>Teljes csomag</Chip>}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const Chip = ({ children, gold }: { children: React.ReactNode; gold?: boolean }) => (
  <span className={`rounded-full px-2.5 py-1 ${gold ? "bg-gold-100 text-gold-600" : "bg-navy-50"}`}>{children}</span>
);
