import "katex/dist/katex.min.css";
import katex from "katex";
import { typedToLatex } from "../../lib/answers/preview";
import type { UIFieldServerProps } from "payload";
import { MathText } from "@/components/MathText";
import { quizQuestionId, testItemId } from "../../lib/content/ids";
import { EXAM_PARTS, partLabel } from "../../lib/content/types";
import { ProofVerdict } from "./ProofVerdict";

const fmtDate = (d?: string | null) =>
  d
    ? new Date(d).toLocaleString("hu-HU", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" })
    : "–";
const fmtDuration = (sec?: number | null) => {
  if (sec == null) return "–";
  const m = Math.floor(sec / 60);
  return m ? `${m} perc ${sec % 60} mp` : `${sec} mp`;
};
/** What the student typed ("e^x - x ≥ 1", "{3; -2}"), rendered the way the site showed it to them. */
function Typed({ text }: { text: string }) {
  if (text.includes("$")) return <MathText text={text} />;
  return <span dangerouslySetInnerHTML={{ __html: katex.renderToString(typedToLatex(text), { throwOnError: false, strict: "ignore" }) }} />;
}

const relId = (v: unknown) => Number(v && typeof v === "object" && "id" in v ? (v as { id: number }).id : v);

/**
 * The "Eredmény" screen in readable form: who, how well, how long – and per task
 * the task, the correct answer and the student's answer. Older results (saved
 * before the task text was stored with them) are matched to the current tasks.
 */
export async function ResultDetails({ id, payload }: UIFieldServerProps) {
  if (!id) return null;
  const doc = await payload.findByID({ collection: "results", id, depth: 0, overrideAccess: true });
  const items = doc.items ?? [];

  const topicIds = [...new Set(items.map((it) => relId(it.topic)).filter(Boolean))];
  const topics = topicIds.length
    ? (await payload.find({ collection: "topics", where: { id: { in: topicIds } }, pagination: false, depth: 0, overrideAccess: true })).docs
    : [];
  const topicName = new Map(topics.map((t) => [t.id, `${t.code} ${t.title}`]));

  // Only for older results without the stored task: look the task up by its id.
  const live = new Map<string, { prompt: string; expected: string }>();
  if (items.some((it) => !it.prompt)) {
    const all = { pagination: false, depth: 0, overrideAccess: true } as const;
    if (doc.kind === "test") {
      for (const t of (await payload.find({ collection: "tests", ...all })).docs)
        for (const p of EXAM_PARTS)
          (t[`part${p}`]?.items ?? []).forEach((it, i) =>
            live.set(testItemId(t.number, p, it.id, i), { prompt: it.prompt ?? "", expected: String(it.answers ?? "") }),
          );
    } else {
      for (const q of (await payload.find({ collection: "quizzes", ...all })).docs)
        (q.questions ?? []).forEach((x, i) => live.set(quizQuestionId(q.id, x.id, i), { prompt: x.prompt ?? "", expected: x.correct ?? "" }));
    }
  }

  const pct = doc.percent ?? 0;
  const tone = pct >= 80 ? "ok" : pct >= 50 ? "mid" : "bad";

  return (
    <div className="bm-result">
      <ul className="bm-result__facts">
        <li>
          <span>Eredmény</span>
          <b className={`bm-result__score is-${tone}`}>
            {doc.score} / {doc.total} <small>({pct}%)</small>
          </b>
        </li>
        <li>
          <span>Időtartam</span>
          <b>{fmtDuration(doc.durationSec)}</b>
        </li>
        <li>
          <span>Beküldve</span>
          <b>{fmtDate(doc.createdAt)}</b>
        </li>
      </ul>

      <h3 className="bm-result__heading">Feladatok</h3>
      <ol className="bm-result__items">
        {items.map((it, k) => {
          const task = it.prompt ? { prompt: it.prompt, expected: it.expected ?? "" } : live.get(it.itemId ?? "");
          const accepted = (task?.expected ?? "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
          const status = it.proof
            ? it.correct
              ? "Levezetés – elfogadva"
              : it.assessment
                ? "Levezetés – nem fogadva el"
                : "Levezetés – értékelésre vár"
            : it.correct
              ? "Helyes"
              : it.given
                ? "Hibás"
                : "Nincs válasz";
          const label = it.label?.trim() || String(k + 1);
          return (
            <li key={it.id ?? k} className={`bm-result__item ${it.correct ? "is-ok" : it.proof && !it.assessment ? "is-pending" : "is-bad"}`}>
              <div className="bm-result__item-head">
                <b>
                  {it.part ? `${partLabel(it.part as 1 | 2 | 3)} · ` : ""}
                  {/\d$/.test(label) ? `${label}.` : label} {doc.kind === "test" ? "feladat" : "kérdés"}
                </b>
                {topicName.get(relId(it.topic)) && <span className="bm-result__topic">{topicName.get(relId(it.topic))}</span>}
                <span className={`bm-result__status ${it.correct ? "is-ok" : "is-bad"}`}>
                  {it.correct ? "✓" : "✗"} {status}
                </span>
              </div>
              {task ? (
                <div className="bm-result__prompt">
                  <MathText text={task.prompt} />
                </div>
              ) : (
                <p className="bm-muted">(Ez a feladat azóta törlődött.)</p>
              )}
              {it.proof ? (
                <div className="bm-result__answers bm-result__answers--proof">
                  <div>
                    <span className="bm-result__label">A diák levezetése</span>
                    <div className="bm-result__proof">
                      {it.given ? it.given.split("\n").filter((l) => l.trim()).map((line, i) => <div key={i}><Typed text={line} /></div>) : "—"}
                    </div>
                  </div>
                  <div>
                    <span className="bm-result__label">A te megoldásod</span>
                    <div className="bm-result__proof">{task?.expected ? <MathText text={task.expected} /> : "—"}</div>
                  </div>
                  <ProofVerdict resultId={doc.id} rowId={it.id ?? ""} assessment={it.assessment} />
                </div>
              ) : (
              <div className="bm-result__answers">
                <div>
                  <span className="bm-result__label">A diák válasza</span>
                  <b className={it.correct ? "is-ok" : "is-bad"}>{it.given ? <Typed text={it.given} /> : "—"}</b>
                </div>
                <div>
                  <span className="bm-result__label">Helyes válasz</span>
                  <b>
                    {accepted.length
                      ? accepted.map((a, i) => (
                          <span key={i}>
                            {i > 0 && <span className="bm-muted"> vagy </span>}
                            <MathText text={a} />
                          </span>
                        ))
                      : "—"}
                  </b>
                </div>
              </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
