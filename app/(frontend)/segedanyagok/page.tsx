import type { Metadata } from "next";
import Link from "next/link";
import { Protected } from "@/components/auth/Protected";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { getResources } from "@/lib/data";
import type { Resource, ResourceListItem } from "@/lib/content/types";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Segédanyagok" };

const byOrder = (a: Resource, b: Resource) => (a.order ?? 999) - (b.order ?? 999) || a.title.localeCompare(b.title, "hu");

/** The downloads of an exam paper, in this order; only the ones that exist are shown. */
const EXAM_FILES = [
  { key: "subjectHu", label: "Feladatlap", lang: "magyar" },
  { key: "subjectRo", label: "Feladatlap", lang: "román" },
  { key: "baremRo", label: "Barem", lang: "román" },
  { key: "baremHu", label: "Barem", lang: "magyar" },
] as const;

export default async function ResourcesPage() {
  const [resources, texts] = await Promise.all([getResources(), getSiteTexts()]);
  const h = texts.pages.resources;
  const formulas = resources.filter((r) => r.kind === "formulas").sort(byOrder);
  const exams = resources.filter((r) => r.kind === "past-exam").sort(byOrder);
  const categories = uniqueLists(formulas.map((r) => r.category));
  const profiles = uniqueLists(exams.map((r) => r.profile));

  return (
    <>
      <PageHeader eyebrow={h.eyebrow} title={h.title} lead={h.lead} />
      <Container className="max-w-5xl">
        <Protected need={{ access: "free" }}>
          <div className="space-y-12">
            <section id="kepletgyujtemeny" className="scroll-mt-24">
              <h2 className="font-display text-2xl font-bold text-navy-800">Képletgyűjtemény</h2>
              <p className="mt-1 text-sm text-muted">
                Témakörönként egy-egy PDF – letöltheted vagy kinyomtathatod. A képleteket{" "}
                <Link href="/kepletkartyak" className="font-semibold text-teal-700 hover:underline">
                  képletkártyákkal
                </Link>{" "}
                is begyakorolhatod.
              </p>
              <div className="mt-6 grid gap-8 md:grid-cols-2">
                {[...categories.map((c) => ({ title: c.title, items: formulas.filter((r) => r.category?.id === c.id) })), { title: "Egyéb", items: formulas.filter((r) => !r.category) }]
                  .filter((g) => g.items.length)
                  .map((g) => (
                    <div key={g.title}>
                      <h3 className="mb-3 text-xs font-bold tracking-wide text-teal-700 uppercase">{g.title}</h3>
                      <ul className="space-y-2">
                        {g.items.map((r) => (
                          <li key={r.id} className="card flex items-center gap-3 p-3">
                            <PdfIcon />
                            <span className="min-w-0 flex-1 font-semibold text-navy-800">{r.title}</span>
                            {r.fileUrl ? <Download href={r.fileUrl}>Letöltés</Download> : <Soon />}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
              {formulas.length === 0 && <p className="mt-4 text-muted">Hamarosan.</p>}
            </section>

            <section id="erettsegi-tetelek" className="scroll-mt-24">
              <h2 className="font-display text-2xl font-bold text-navy-800">Korábbi érettségi tételek</h2>
              <p className="mt-1 text-sm text-muted">
                Hivatalos tételek a feladatlappal magyarul és románul, és a pontozási útmutatóval (barem). A barem hivatalosan csak román
                nyelven jelenik meg.
              </p>
              {[...profiles, { id: "", title: "Egyéb tételek", order: 9999 }].map((p) => {
                const list = exams.filter((r) => (r.profile?.id ?? "") === p.id);
                if (!list.length) return null;
                return (
                  <div key={p.id || "egyeb"} className="mt-6">
                    <h3 className="mb-3 text-xs font-bold tracking-wide text-teal-700 uppercase">{p.title}</h3>
                    <ul className="space-y-2">
                      {list.map((r) => {
                        const files = EXAM_FILES.filter((f) => r.files?.[f.key]);
                        return (
                          <li key={r.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                            <span className="flex min-w-0 flex-1 items-center gap-3">
                              <PdfIcon />
                              <span className="font-semibold text-navy-800">{r.title}</span>
                            </span>
                            {files.length ? (
                              <span className="flex flex-wrap gap-2">
                                {files.map((f) => (
                                  <Download key={f.key} href={r.files![f.key]!}>
                                    {f.label} <span className="font-normal text-muted">· {f.lang}</span>
                                  </Download>
                                ))}
                              </span>
                            ) : (
                              <Soon />
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
              {exams.length === 0 && <p className="mt-4 text-muted">Hamarosan.</p>}
            </section>
          </div>
        </Protected>
      </Container>
    </>
  );
}

/** The distinct list items used, in their admin order. */
function uniqueLists(items: (ResourceListItem | undefined)[]) {
  const map = new Map<string, ResourceListItem>();
  for (const it of items) if (it) map.set(it.id, it);
  return [...map.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, "hu"));
}

const PdfIcon = () => (
  <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-bad-50 text-xs font-bold text-bad-600">
    PDF
  </span>
);

const Download = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener" download className="btn-secondary px-3 py-1.5 text-sm whitespace-nowrap">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden className="mr-1 inline">
      <path d="M12 4v12m0 0l-5-5m5 5l5-5M5 20h14" />
    </svg>
    {children}
  </a>
);

const Soon = () => <span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-semibold text-muted">hamarosan</span>;
