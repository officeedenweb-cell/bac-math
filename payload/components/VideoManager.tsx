import { VideoUploadGuide } from "./VideoUploadGuide";
import type { AdminViewServerProps } from "payload";
import { EXAM_PARTS, ordinalLabel, partLabel } from "../../lib/content/types";
import type { Media } from "../../payload-types";
import { AdminFilters } from "./AdminFilters";
import { AdminPage } from "./AdminPage";
import { plainExcerpt } from "./excerpt";
import { testItemHref } from "./links";
import { VideoRow, type VideoRowProps } from "./VideoRow";

const param = (v: unknown) => (Array.isArray(v) ? String(v[0] ?? "") : String(v ?? ""));
const asVideo = (v: unknown): VideoRowProps["video"] => {
  if (!v || typeof v !== "object") return null;
  const m = v as Media;
  return { id: m.id, filename: m.filename ?? m.title, url: m.url ?? "" };
};

/**
 * /admin/megoldovideok – every video of the site in one place:
 *  • each topic's one explainer video (shown on the topic page),
 *  • each test item's own solution video (shown in the test evaluation).
 * Attach / replace / remove in place. Filters keep it usable with many tests; every
 * block is collapsible and opens by itself when something is still missing.
 */
export async function VideoManagerView(props: AdminViewServerProps) {
  const { payload } = props.initPageResult.req;
  const sp = props.searchParams ?? {};
  const fWhat = param(sp.mit); // "temakor" | "feladat" | ""
  const fTest = Number(param(sp.teszt)) || 0;
  const fPart = Number(param(sp.resz)) || 0;
  const fTopic = Number(param(sp.temakor)) || 0;
  const fStatus = param(sp.allapot); // "hianyzik" | "van" | ""
  const fQuery = param(sp.q).trim().toLowerCase();
  const filtered = !!(fWhat || fTest || fPart || fTopic || fStatus || fQuery);

  const [tests, topics] = await Promise.all([
    payload.find({ collection: "tests", pagination: false, depth: 1, sort: "number", overrideAccess: true }),
    payload.find({ collection: "topics", pagination: false, depth: 1, joins: false, sort: "sortKey", overrideAccess: true }),
  ]);
  const topicName = new Map(topics.docs.map((t) => [t.id, `${t.code} ${t.title}`]));
  const statusOk = (r: VideoRowProps) => (fStatus !== "hianyzik" || !r.video) && (fStatus !== "van" || !!r.video);
  const queryOk = (r: VideoRowProps) => !fQuery || `${r.name} ${r.excerpt} ${r.topic}`.toLowerCase().includes(fQuery);

  // ---- Topic explainer videos ----
  const topicRows: VideoRowProps[] = topics.docs.map((t) => ({
    target: { topicId: t.id },
    anchor: `temakor-${t.id}`,
    name: `${t.code} ${t.title}`,
    href: `/admin/collections/topics/${t.id}`,
    excerpt: "",
    topic: "",
    topicId: t.id,
    video: asVideo(t.video),
  }));
  // Test / part filters are about test items, so they hide the topic block.
  const showTopics = fWhat !== "feladat" && !fTest && !fPart;
  const shownTopics = showTopics ? topicRows.filter((r) => (!fTopic || r.topicId === fTopic) && statusOk(r) && queryOk(r)) : [];

  // ---- Test items' solution videos ----
  const groups = tests.docs.map((t) => ({
    test: t,
    parts: EXAM_PARTS.map((p) => ({
      part: p,
      rows: (t[`part${p}`]?.items ?? []).map((it, i): VideoRowProps => {
        const label = it.label?.trim() || String(i + 1);
        const topicId = Number(typeof it.topic === "object" ? it.topic?.id : it.topic);
        return {
          target: { testId: t.id, part: p, rowId: it.id ?? "" },
          anchor: `feladat-${it.id}`,
          name: `${t.title} · ${partLabel(p)} · ${ordinalLabel(label)} feladat`,
          href: testItemHref(t.id, p, i),
          excerpt: plainExcerpt(it.prompt, 140),
          topic: topicName.get(topicId) ?? "",
          topicId,
          video: asVideo(it.video),
        };
      }),
    })),
  }));
  const itemRows = groups.flatMap((g) => g.parts.flatMap((p) => p.rows));
  const shown =
    fWhat === "temakor"
      ? []
      : groups
          .filter((g) => !fTest || g.test.number === fTest)
          .map((g) => ({
            ...g,
            parts: g.parts
              .filter((p) => !fPart || p.part === fPart)
              .map((p) => ({ ...p, rows: p.rows.filter((r) => (!fTopic || r.topicId === fTopic) && statusOk(r) && queryOk(r)) }))
              .filter((p) => p.rows.length > 0),
          }))
          .filter((g) => g.parts.length > 0);
  const shownItems = shown.reduce((n, g) => n + g.parts.reduce((m, p) => m + p.rows.length, 0), 0);

  const missingTopics = topicRows.filter((r) => !r.video).length;
  const missingItems = itemRows.filter((r) => !r.video).length;
  const status = (have: number, all: number) => (have === all ? `✓ ${have} / ${all} videó` : `${have} / ${all} videó · ${all - have} hiányzik`);

  return (
    <AdminPage
      props={props}
      title="Videók"
      lead={
        <>
          Kétféle videó van. <b>A témakör videója</b> (témakörönként egy) a témakör oldalán jelenik meg. <b>A feladat megoldóvideója</b> egy
          próbatétel-feladat megoldása – a diák a kiértékelésnél, a feladat alatt nézheti meg. A <b>Videó feltöltése</b> gombbal kiválasztod a
          fájlt (.mp4), és mentés után a videó azonnal a helyére kerül; egy már feltöltött videót a <b>Meglévőből választ</b> gombbal csatolhatsz.
        </>
      }
    >
      <VideoUploadGuide />
      <p className="bm-summary">
        Témakörök: {topicRows.length - missingTopics} / {topicRows.length} videó · Próbatétel-feladatok: {itemRows.length - missingItems} /{" "}
        {itemRows.length} megoldóvideó
      </p>

      <AdminFilters
        search="név vagy a feladat szövege, pl. haladvány"
        count={`${shownTopics.length + shownItems} találat`}
        selects={[
          {
            name: "mit",
            label: "Mit",
            options: [
              { value: "", label: "Mind" },
              { value: "temakor", label: "Témakörök videói" },
              { value: "feladat", label: "Feladatok megoldóvideói" },
            ],
          },
          { name: "teszt", label: "Próbatétel", options: [{ value: "", label: "Mind" }, ...tests.docs.map((t) => ({ value: String(t.number), label: t.title }))] },
          { name: "resz", label: "Rész", options: [{ value: "", label: "Mind" }, ...EXAM_PARTS.map((p) => ({ value: String(p), label: partLabel(p) }))] },
          {
            name: "temakor",
            label: "Témakör",
            options: [{ value: "", label: "Mind" }, ...topics.docs.map((t) => ({ value: String(t.id), label: `${t.code} ${t.title}` }))],
          },
          {
            name: "allapot",
            label: "Videó",
            options: [
              { value: "", label: "Mind" },
              { value: "hianyzik", label: "Még nincs videó" },
              { value: "van", label: "Van videó" },
            ],
          },
        ]}
      />

      {shownTopics.length === 0 && shown.length === 0 && <p className="bm-muted">Nincs a szűrésnek megfelelő videó.</p>}

      {shownTopics.length > 0 && (
        <details className="bm-video-group" open={filtered || missingTopics > 0}>
          <summary>
            <span className="bm-video-group__title">A témakörök videói</span>
            <span className={missingTopics ? "bm-missing" : "bm-ok"}>{status(topicRows.length - missingTopics, topicRows.length)}</span>
          </summary>
          <p className="bm-muted" style={{ margin: "0 0 10px" }}>
            Témakörönként egy videó, a témakör oldalán jelenik meg.
          </p>
          <ul className="bm-video-list">
            {shownTopics.map((r) => (
              <VideoRow key={r.anchor} {...r} />
            ))}
          </ul>
        </details>
      )}

      {shown.length > 0 && <h2 className="bm-video-section">A próbatétel-feladatok megoldóvideói</h2>}
      {shown.map(({ test, parts }) => {
        const rows = parts.flatMap((p) => p.rows);
        const lacking = rows.filter((r) => !r.video).length;
        return (
          <details key={test.id} className="bm-video-group" open={filtered || lacking > 0 || shown.length === 1}>
            <summary>
              <span className="bm-video-group__title">{test.title}</span>
              <span className={lacking ? "bm-missing" : "bm-ok"}>{status(rows.length - lacking, rows.length)}</span>
            </summary>
            {parts.map(({ part, rows: partRows }) => (
              <div key={part}>
                <h3>{partLabel(part)}</h3>
                <ul className="bm-video-list">
                  {partRows.map((r) => (
                    <VideoRow key={r.anchor} {...r} />
                  ))}
                </ul>
              </div>
            ))}
          </details>
        );
      })}
    </AdminPage>
  );
}
