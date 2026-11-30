import Link from "next/link";
import "katex/dist/katex.min.css";
import type { AdminViewServerProps } from "payload";
import { MathText } from "@/components/MathText";
import { EXAM_PARTS, ordinalLabel, partLabel } from "../../lib/content/types";
import { AdminFilters } from "./AdminFilters";
import { AdminPage } from "./AdminPage";
import { PRACTICE_TARGET, testItemHref } from "./links";

/** "Állapot" filter: which kind of missing content to show. */
const STATUS = [
  { value: "", label: "Mind" },
  { value: "teendo", label: "Van teendő" },
  { value: "kesz", label: "Minden megvan" },
  { value: "nincs-csoport", label: "Nincs csoportba sorolva" },
  { value: "nincs-temakor-video", label: "Nincs témakör-videó" },
  { value: "nincs-video", label: "Hiányzó feladat-megoldóvideó" },
  { value: "nincs-kviz", label: "Nincs kvíz" },
  { value: "nincs-gyakorlo", label: "Nincs gyakorló feladatsor" },
  { value: "keves-gyakorlo", label: `Kevesebb mint ${PRACTICE_TARGET} gyakorló feladat` },
  { value: "nincs-megoldas", label: "Gyakorló feladat megoldás nélkül" },
] as const;
type Status = (typeof STATUS)[number]["value"];

const param = (v: unknown) => (Array.isArray(v) ? String(v[0] ?? "") : String(v ?? ""));

/** /admin/temakorok-attekintes – everything that belongs to each topic on one screen, with filters and edit / upload links. */
export async function TopicsOverviewView(props: AdminViewServerProps) {
  const { payload } = props.initPageResult.req;
  const sp = props.searchParams ?? {};
  const fTest = param(sp.teszt); // test number, or "nincs" = in no test
  const fPart = Number(param(sp.resz)) || 0;
  const fGroup = Number(param(sp.csoport)) || 0;
  const fStatus = param(sp.allapot) as Status;
  const fQuery = param(sp.q).trim().toLowerCase();

  const all = { pagination: false, depth: 0, overrideAccess: true } as const;
  const [topics, quizzes, practice, tests, groups] = await Promise.all([
    payload.find({ collection: "topics", ...all, sort: "sortKey" }),
    payload.find({ collection: "quizzes", ...all }),
    payload.find({ collection: "practice-sets", ...all }),
    payload.find({ collection: "tests", ...all, sort: "number" }),
    payload.find({ collection: "topic-groups", ...all, sort: ["part", "order"] }),
  ]);
  const groupName = new Map(groups.docs.map((g) => [g.id, `${"I".repeat(Number(g.part))}. rész · ${g.title}`]));
  const idOf = (v: unknown) => Number(v && typeof v === "object" && "id" in v ? (v as { id: number }).id : v);

  // Everything per topic, with what is missing.
  const rows = topics.docs.map((t) => {
    const tq = quizzes.docs.filter((q) => idOf(q.topic) === t.id);
    const tp = practice.docs.filter((p) => idOf(p.topic) === t.id);
    const formula = tp.map((p) => p.intro).find(Boolean);
    const allItems = tests.docs.flatMap((test) =>
      EXAM_PARTS.flatMap((part) =>
        (test[`part${part}`]?.items ?? [])
          .map((it, i) => ({ it, i }))
          .filter(({ it }) => idOf(it.topic) === t.id)
          .map(({ it, i }) => ({
            rowId: it.id,
            test,
            part,
            href: testItemHref(test.id, part, i),
            name: `${test.title} · ${partLabel(part)} · ${ordinalLabel(it.label?.trim() || String(i + 1))} feladat`,
            hasVideo: !!it.video,
          })),
      ),
    );
    const items = allItems.filter((x) => (!fTest || fTest === "nincs" || x.test.number === Number(fTest)) && (!fPart || x.part === fPart));
    const practiceCount = tp.reduce((n, p) => n + (p.items?.length ?? 0), 0);
    const noSolution = tp.reduce((n, p) => n + (p.items ?? []).filter((x) => !x.answer && !x.solution).length, 0);
    const noVideo = allItems.filter((x) => !x.hasVideo).length;
    const hasTopicVideo = !!t.video;
    const groupId = idOf(t.group) || 0;
    const flags = {
      "nincs-csoport": !groupId,
      "nincs-temakor-video": !hasTopicVideo,
      "nincs-video": noVideo > 0,
      "nincs-kviz": !tq.length,
      "nincs-gyakorlo": !tp.length,
      "keves-gyakorlo": tp.length > 0 && practiceCount < PRACTICE_TARGET,
      "nincs-megoldas": noSolution > 0,
    };
    const warnings = [
      flags["nincs-csoport"] && "nincs csoportba sorolva (a diák az „Egyéb témakörök” között látja)",
      flags["nincs-temakor-video"] && "nincs témakör-videó",
      flags["nincs-kviz"] && "nincs kvíz",
      flags["nincs-gyakorlo"] && "nincs gyakorló feladatsor",
      flags["keves-gyakorlo"] && `csak ${practiceCount} gyakorló feladat (${PRACTICE_TARGET} ajánlott)`,
      flags["nincs-megoldas"] && `${noSolution} gyakorló feladat megoldás nélkül`,
      flags["nincs-video"] && `${noVideo} feladat-megoldóvideó hiányzik`,
    ].filter(Boolean) as string[];
    return { t, tq, tp, formula, allItems, items, flags, warnings, hasTopicVideo, groupId };
  });

  const shown = rows.filter((r) => {
    if (fQuery && !`${r.t.code ?? ""} ${r.t.title}`.toLowerCase().includes(fQuery)) return false;
    if (fGroup && r.groupId !== fGroup) return false;
    if (fTest === "nincs") {
      if (r.allItems.length) return false;
    } else if ((fTest || fPart) && !r.items.length) return false;
    if (fStatus === "teendo") return r.warnings.length > 0;
    if (fStatus === "kesz") return r.warnings.length === 0;
    if (fStatus) return r.flags[fStatus];
    return true;
  });

  return (
    <AdminPage
      props={props}
      title="Témakörök áttekintése"
      lead="Témakörönként minden egy helyen: a képlet, a témakör videója, a kvízek, a gyakorló feladatok és a próbatétel-feladatok, amelyek ide vezetnek."
    >
      <div className="bm-actions" style={{ marginBottom: 16 }}>
        <Link className="btn btn--style-secondary btn--size-small" href="/admin/collections/topics/create">
          ＋ Új témakör
        </Link>
      </div>
      <AdminFilters
        search="kód vagy név, pl. 1.3 vagy haladvány"
        count={`${shown.length} / ${rows.length} témakör`}
        selects={[
          {
            name: "teszt",
            label: "Próbatétel",
            options: [
              { value: "", label: "Mind" },
              ...tests.docs.map((t) => ({ value: String(t.number), label: t.title })),
              { value: "nincs", label: "Egyik próbatételben sincs" },
            ],
          },
          {
            name: "csoport",
            label: "Csoport",
            options: [{ value: "", label: "Mind" }, ...groups.docs.map((g) => ({ value: String(g.id), label: groupName.get(g.id) ?? g.title }))],
          },
          { name: "resz", label: "Rész", options: [{ value: "", label: "Mind" }, ...EXAM_PARTS.map((p) => ({ value: String(p), label: partLabel(p) }))] },
          { name: "allapot", label: "Állapot", options: STATUS.map((s) => ({ ...s })) },
        ]}
      />

      <div className="bm-topics">
        {shown.length === 0 && <p className="bm-muted">Nincs a szűrésnek megfelelő témakör.</p>}
        {shown.map(({ t, tq, tp, formula, items, warnings, hasTopicVideo, groupId }) => (
          <section key={t.id} className="bm-topic">
            <header className="bm-topic__head">
              <span className="bm-code">{t.code}</span>
              <h2>{t.title}</h2>
              <span className="bm-muted">{groupName.get(groupId) ?? "nincs csoport"}</span>
              {t.access === "premium" && <span className="bm-badge bm-badge--update">Teljes csomag</span>}
              <span className="bm-topic__links">
                <a href={`/temakorok/${t.slug}`} target="_blank" rel="noreferrer">
                  Weboldalon ↗
                </a>
                <a href={`/admin/collections/topics/${t.id}`}>Szerkesztés</a>
              </span>
            </header>
            {warnings.length > 0 ? <p className="bm-topic__warn">Teendő: {warnings.join(" · ")}</p> : <p className="bm-topic__ok">✓ Minden megvan</p>}

            <div className="bm-topic__grid">
              <div>
                <h3>Képlet</h3>
                {formula ? (
                  <div className="bm-topic__formula">
                    <MathText text={formula} />
                  </div>
                ) : (
                  <p className="bm-muted">Nincs megadva – a gyakorló feladatsor „Képlet” mezőjében adhatod meg.</p>
                )}
              </div>

              <div>
                <h3>A témakör videója</h3>
                {hasTopicVideo ? <p className="bm-ok">▶ Van videó</p> : <p className="bm-missing">Még nincs</p>}
                <a className="bm-small" href={`/admin/megoldovideok?mit=temakor#temakor-${t.id}`}>
                  {hasTopicVideo ? "Csere / levétel" : "＋ Videó feltöltése"}
                </a>
              </div>

              <div>
                <h3>Kvíz</h3>
                {tq.length ? (
                  <ul>
                    {tq.map((q) => (
                      <li key={q.id}>
                        <a href={`/admin/collections/quizzes/${q.id}`}>{q.title}</a> – {q.questions?.length ?? 0} kérdés
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="bm-muted">Még nincs.</p>
                )}
                <Link className="bm-small" href="/admin/feltoltes?mit=kviz">
                  ＋ Kvíz feltöltése
                </Link>
              </div>

              <div>
                <h3>Gyakorló feladatok</h3>
                {tp.length ? (
                  <ul>
                    {tp.map((p) => {
                      const n = p.items?.length ?? 0;
                      const miss = (p.items ?? []).filter((x) => !x.answer && !x.solution).length;
                      return (
                        <li key={p.id}>
                          <a href={`/admin/collections/practice-sets/${p.id}`}>{p.title}</a> – {n} feladat
                          {miss > 0 && <span className="bm-muted"> ({miss} megoldás nélkül)</span>}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="bm-muted">Még nincs.</p>
                )}
                <Link className="bm-small" href="/admin/feltoltes?mit=gyakorlo">
                  ＋ Feladatsor feltöltése
                </Link>
              </div>

              <div>
                <h3>Próbatétel-feladatok</h3>
                {items.length ? (
                  <ul>
                    {items.map((x) => (
                      <li key={`${x.test.id}-${x.rowId}`}>
                        <a href={x.href} title="A feladat megnyitása a próbatételben">
                          {x.name}
                        </a>{" "}
                        <a
                          href={`/admin/megoldovideok?teszt=${x.test.number}#feladat-${x.rowId}`}
                          className={x.hasVideo ? "bm-ok" : "bm-missing"}
                          title="Megoldóvideó kezelése a Videók oldalon"
                        >
                          {x.hasVideo ? "▶ megoldóvideó" : "nincs megoldóvideó"}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="bm-muted">Egyetlen próbatétel-feladat sem tartozik ide.</p>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>
    </AdminPage>
  );
}
