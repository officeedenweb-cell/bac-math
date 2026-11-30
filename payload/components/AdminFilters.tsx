"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export interface FilterSelect {
  /** URL parameter, e.g. "teszt". */
  name: string;
  label: string;
  /** First option ("Mind") has the value "". */
  options: { value: string; label: string }[];
}

/**
 * Filter bar of the custom admin pages. Every choice goes into the URL
 * (?teszt=1&resz=1…), so a filtered view can be bookmarked or linked from the
 * dashboard, and the page itself filters on the server.
 */
export function AdminFilters({ selects, search, count }: { selects: FilterSelect[]; search?: string; count?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const s = next.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  // Search applies after a short pause in typing.
  useEffect(() => {
    if (!search || q === (params.get("q") ?? "")) return;
    const t = setTimeout(() => go({ q: q.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = selects.some((s) => params.get(s.name)) || !!params.get("q");

  return (
    <div className="bm-filters">
      {search && (
        <label className="bm-filters__field bm-filters__field--search">
          <span>Keresés</span>
          <input type="search" value={q} placeholder={search} onChange={(e) => setQ(e.target.value)} />
        </label>
      )}
      {selects.map((s) => (
        <label key={s.name} className="bm-filters__field">
          <span>{s.label}</span>
          <select value={params.get(s.name) ?? ""} onChange={(e) => go({ [s.name]: e.target.value })}>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      <div className="bm-filters__end">
        {count && <span className="bm-filters__count">{count}</span>}
        {active && (
          <button
            type="button"
            className="bm-filters__reset"
            onClick={() => {
              setQ("");
              router.replace(pathname, { scroll: false });
            }}
          >
            Szűrők törlése ✕
          </button>
        )}
      </div>
    </div>
  );
}
