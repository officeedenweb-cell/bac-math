"use client";
import "katex/dist/katex.min.css";
import { Fragment, useRef, useState } from "react";
import { MathText } from "@/components/MathText";
import { answerKindLabel } from "@/lib/answers/check";
import type { CommitResult, ImportPlan } from "@/lib/import/docx-import";

const TYPE_LABEL = { kviz: "Kvíz", teszt: "Próbatétel", gyakorlo: "Gyakorló feladatsor" } as const;
const TEMPLATES = [
  { label: "Kvíz", file: "Kviz" },
  { label: "Próbatétel", file: "Teszt" },
  { label: "Gyakorló feladatok", file: "Gyakorlo" },
];

type Done = CommitResult;
export type TemplateKind = keyof typeof TYPE_LABEL;

async function toBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

async function post<T>(path: string, file: string): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Hiba történt.");
  return json as T;
}

/**
 * Upload a filled-in template → preview with issues → import (create or update).
 * In the step-by-step wizard: `expect` rejects a template of another kind, and
 * `onDone` takes over after saving (the wizard shows the next steps).
 */
export function ImportClient({
  expect,
  onDone,
  showTemplates = true,
}: { expect?: TemplateKind; onDone?: (d: Done) => void; showTemplates?: boolean } = {}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [payloadFile, setPayloadFile] = useState<string | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setDone(null);
    setPlan(null);
    if (!/\.docx$/i.test(file.name)) {
      setError("Csak .docx fájl tölthető fel (Word dokumentum). A régi .doc formátumot mentsd el .docx-ként.");
      return;
    }
    setFileName(file.name);
    setBusy("preview");
    try {
      const b64 = await toBase64(file);
      setPayloadFile(b64);
      setPlan(await post<ImportPlan>("/api/import/preview", b64));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Az előnézet nem sikerült.");
    } finally {
      setBusy(null);
    }
  }

  async function commit() {
    if (!payloadFile) return;
    setBusy("commit");
    setError(null);
    try {
      const d = await post<Done>("/api/import/commit", payloadFile);
      if (onDone) onDone(d);
      else setDone(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Az importálás nem sikerült.");
    } finally {
      setBusy(null);
    }
  }

  function reset() {
    setPlan(null);
    setDone(null);
    setError(null);
    setFileName("");
    setPayloadFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  const result = plan?.result;
  const wrongKind = !!(expect && result?.kind && result.kind !== expect);
  const errors = [
    ...(wrongKind && result?.kind
      ? [
          {
            level: "error" as const,
            message: `Ez egy „${TYPE_LABEL[result.kind]}” sablon, itt viszont „${TYPE_LABEL[expect!]}” feltöltése zajlik. Válaszd a megfelelő feltöltést a „Feltöltés” oldalon, vagy töltsd fel a jó fájlt.`,
          },
        ]
      : []),
    ...(result?.issues.filter((i) => i.level === "error") ?? []),
  ];
  const warnings = result?.issues.filter((i) => i.level === "warning") ?? [];

  return (
    <div>
      {showTemplates && (
      <>
      <p className="bm-lead">
        Töltsd ki a sablont Wordben, majd töltsd fel itt. Feltöltés előtt megmutatjuk, hogyan fog kinézni, és ha valami hibás,
        sorszámmal jelezzük. Ugyanazzal a témakörrel és címmel újra feltöltve a korábbi anyag frissül – a hozzáférési beállítás és a
        próbatételekhez csatolt videók megmaradnak.
      </p>

      <div className="bm-templates">
        <strong>Sablonok letöltése:</strong>
        {TEMPLATES.map((t) => (
          <span key={t.file}>
            {t.label}: <a href={`/api/import/template/BACmath_${t.file}_sablon.docx`} download>üres</a> ·{" "}
            {t.file === "Teszt" ? (
              <>
                példa:{" "}
                {(["", "_II", "_III"] as const).map((suffix, n) => (
                  <Fragment key={suffix}>
                    {n > 0 && ", "}
                    <a href={`/api/import/template/BACmath_Teszt_pelda${suffix}.docx`} download>
                      {"I".repeat(n + 1)}. rész
                    </a>
                  </Fragment>
                ))}
              </>
            ) : (
              <a href={`/api/import/template/BACmath_${t.file}_pelda.docx`} download>kitöltött példa</a>
            )}
          </span>
        ))}
        <span>
          <a href="/api/import/template/BACmath_Kepletiras_puska.docx" download>Képletírási puska</a> (gyök, kitevő, tört … Wordben)
        </span>
      </div>
      </>
      )}

      {!done && (
        <label className={`bm-drop ${busy ? "is-busy" : ""}`}>
          <input
            ref={inputRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => onFile(e.target.files?.[0])}
            disabled={!!busy}
          />
          <span className="bm-drop__title">{busy === "preview" ? "Feldolgozás…" : fileName || "Válaszd ki a kitöltött .docx fájlt"}</span>
          <span className="bm-drop__hint">Kattints ide, vagy húzd ide a fájlt.</span>
        </label>
      )}

      {error && <div className="bm-alert bm-alert--error">{error}</div>}

      {done && (
        <div className="bm-alert bm-alert--ok">
          <strong>{done.created ? "Sikeres importálás – új anyag jött létre." : "Sikeres importálás – a meglévő anyag frissült."}</strong>
          <div className="bm-actions">
            <a className="btn btn--style-primary btn--size-medium" href={`/admin/collections/${done.collection}/${done.id}`}>
              Megnyitás szerkesztésre
            </a>
            <button type="button" className="btn btn--style-secondary btn--size-medium" onClick={reset}>
              Újabb fájl feltöltése
            </button>
          </div>
        </div>
      )}

      {result && !done && (
        <section className="bm-preview">
          <h2>Előnézet</h2>
          <dl className="bm-meta">
            <div>
              <dt>Típus</dt>
              <dd>{result.kind ? TYPE_LABEL[result.kind] : "—"}</dd>
            </div>
            <div>
              <dt>Cím</dt>
              <dd>{result.title || "—"}</dd>
            </div>
            {result.kind === "teszt" ? (
              <div>
                <dt>Próbatétel · rész</dt>
                <dd>
                  {result.testNumber ? `${result.testNumber}. próbatétel` : "—"} · {"I".repeat(result.part)}. rész
                </dd>
              </div>
            ) : (
              <div>
                <dt>Témakör</dt>
                <dd>
                  {plan?.topicLabel ?? (result.kind ? result.topicCode : "—")}
                  {"newTopic" in result && result.newTopic && (
                    <span className="bm-badge bm-badge--new" style={{ marginLeft: 8 }}>
                      új
                    </span>
                  )}
                </dd>
              </div>
            )}
            <div>
              <dt>Mentéskor</dt>
              <dd>
                {errors.length > 0 ? (
                  "Nem menthető, amíg hibás"
                ) : plan?.action === "create" ? (
                  <span className="bm-badge bm-badge--new">{plan.actionText ?? "Új anyag jön létre"}</span>
                ) : plan?.action === "update" ? (
                  <span className="bm-badge bm-badge--update">{plan.actionText ?? "A meglévő anyag tartalma lecserélődik"}</span>
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>

          {errors.length > 0 && (
            <div className="bm-alert bm-alert--error">
              <strong>{errors.length} hiba – javítsd a Word fájlban, majd töltsd fel újra:</strong>
              <ul>
                {errors.map((i, k) => (
                  <li key={k}>
                    {i.row ? <b>{i.row}. sor: </b> : null}
                    {i.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {warnings.length > 0 && (
            <div className="bm-alert bm-alert--warn">
              <strong>Figyelmeztetés (az importálást nem akadályozza):</strong>
              <ul>
                {warnings.map((i, k) => (
                  <li key={k}>
                    {i.row ? <b>{i.row}. sor: </b> : null}
                    {i.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Rows result={result} />

          <div className="bm-actions">
            <button
              type="button"
              className="btn btn--style-primary btn--size-medium"
              disabled={errors.length > 0 || !plan?.action || !!busy}
              onClick={commit}
            >
              {busy === "commit" ? "Importálás…" : plan?.action === "update" ? "Importálás (frissítés)" : "Importálás"}
            </button>
            <button type="button" className="btn btn--style-secondary btn--size-medium" onClick={reset} disabled={!!busy}>
              Mégse
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

/** The teacher's note to the student, shown under the task in the preview. */
function Hint({ text }: { text?: string }) {
  return text ? (
    <p className="bm-muted" style={{ margin: "6px 0 0" }}>
      <strong>Megjegyzés a diáknak: </strong>
      <MathText text={text} />
    </p>
  ) : null;
}

function Rows({ result }: { result: ImportPlan["result"] }) {
  if (result.kind === "kviz") {
    return (
      <Table head={["#", "Feladat", "Helyes válasz", "Rossz válaszok"]}>
        {result.questions.map((q, i) => (
          <tr key={i}>
            <td>{i + 1}</td>
            <td>
              <MathText text={q.prompt} />
              <Hint text={q.hint} />
            </td>
            <td className="bm-ok">
              <MathText text={q.correct} />
            </td>
            <td>
              {q.distractors.map((d, k) => (
                <span key={k} className="bm-chip">
                  <MathText text={d} />
                </span>
              ))}
            </td>
          </tr>
        ))}
      </Table>
    );
  }
  if (result.kind === "teszt") {
    return (
      <Table head={["#", "Feladat", "Témakör", "Válaszok"]}>
        {result.items.map((it) => (
          <tr key={it.label}>
            <td>{it.label}</td>
            <td>
              {it.intro && (
                <p className="bm-muted" style={{ margin: "0 0 6px" }}>
                  <strong>Közös bevezető: </strong>
                  <MathText text={it.intro} />
                </p>
              )}
              <MathText text={it.prompt} />
              <Hint text={it.hint} />
            </td>
            <td>{it.topicCode}</td>
            <td className="bm-ok">
              {it.kind === "proof" ? (
                <span className="bm-chip">Levezetés – a diák leírja, és a megoldással összeveti</span>
              ) : it.kind === "choice" ? (
                <>
                  <span className="bm-chip" title="Helyes válasz">
                    ✓ <MathText text={it.answers[0] ?? ""} />
                  </span>
                  {(it.distractors ?? []).map((d, k) => (
                    <span key={k} className="bm-chip bm-muted" title="Rossz válasz">
                      ✗ <MathText text={d} />
                    </span>
                  ))}
                  <small className="bm-muted" style={{ display: "block" }}>feleletválasztós (A–D)</small>
                </>
              ) : (
                it.answers.map((a, k) => (
                  <span key={k} className="bm-chip" title="Így ismerte fel a rendszer">
                    <MathText text={a} />
                    <small className="bm-muted" style={{ display: "block", fontWeight: 400 }}>
                      {answerKindLabel(a) ?? "nem ellenőrizhető"}
                    </small>
                  </span>
                ))
              )}
            </td>
          </tr>
        ))}
      </Table>
    );
  }
  if (result.kind === "gyakorlo") {
    return (
      <>
        <p className="bm-small">
          <strong>Képlet: </strong>
          {result.intro ? <MathText text={result.intro} /> : <em className="bm-muted">nincs megadva (ha az adminban van, megmarad)</em>}
        </p>
        <Table head={["#", "Feladat", "Válasz", "Megoldás"]}>
        {result.items.map((it, i) => (
          <tr key={i}>
            <td>{i + 1}</td>
            <td>
              <MathText text={it.prompt} />
              <Hint text={it.hint} />
            </td>
            <td>{it.answer ? <MathText text={it.answer} /> : <em className="bm-muted">nincs</em>}</td>
            <td className="bm-small">{it.solution ? <MathText text={it.solution} /> : <em className="bm-muted">nincs</em>}</td>
          </tr>
        ))}
        </Table>
      </>
    );
  }
  return null;
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="bm-table-wrap">
      <table className="bm-table">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
