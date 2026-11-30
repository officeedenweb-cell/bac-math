"use client";
import katex from "katex";
import { useMemo, useRef, useState, type RefObject } from "react";
import type { AnswerShape } from "@/lib/answers/check";
import { typedToLatex } from "@/lib/answers/preview";
import { AnswerGuide } from "./AnswerGuide";
import { MatrixInput } from "./MatrixInput";

type Key = { label: string; insert: string; title: string };
/** The same math keys on every answer field, whatever the task (the shape of the answer is not given away). */
const KEYS: Key[] = [
  { label: "√", insert: "√(", title: "Négyzetgyök" },
  { label: "a/b", insert: "/", title: "Tört" },
  { label: "xⁿ", insert: "^", title: "Hatvány" },
  { label: "( )", insert: "()", title: "Zárójel" },
  { label: "−", insert: "-", title: "Mínusz" },
  { label: "=", insert: " = ", title: "Egyenlőség" },
  { label: "x", insert: "x", title: "x változó" },
  { label: "π", insert: "π", title: "Pi" },
  { label: "eˣ", insert: "e^(", title: "e hatványa" },
  { label: "ln", insert: "ln(", title: "Természetes logaritmus" },
  { label: "≥", insert: " ≥ ", title: "Nagyobb vagy egyenlő" },
  { label: "≤", insert: " ≤ ", title: "Kisebb vagy egyenlő" },
  { label: "∞", insert: "∞", title: "Végtelen" },
  { label: "{ }", insert: "{}", title: "Halmaz (megoldások)" },
  { label: "∪", insert: " ∪ ", title: "Unió (intervallumok)" },
  { label: ";", insert: "; ", title: "Elválasztás (több megoldás)" },
];

/** Live KaTeX rendering of typed text, line by line. */
function renderTyped(value: string) {
  return value
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => katex.renderToString(`\\displaystyle ${typedToLatex(l)}`, { throwOnError: false, strict: "ignore" }));
}

/** The math keyboard + "Hogyan írjam be?" help, shared by the answer field and the derivation field. */
function MathKeys({
  id,
  target,
  value,
  onChange,
  disabled,
}: {
  id: string;
  target: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const [help, setHelp] = useState(false);

  function insert(text: string) {
    const el = target.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + text + value.slice(end));
    // Put the caret inside "()" / "{}" / "√(" so the student can keep typing.
    const caret = start + (text === "()" || text === "{}" ? 1 : text.length);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  }

  return (
    <>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Matematikai jelek">
        {KEYS.map((k) => (
          <button
            key={k.label}
            type="button"
            title={k.title}
            aria-label={k.title}
            disabled={disabled}
            onClick={() => insert(k.insert)}
            className="min-w-11 rounded-lg border border-navy-200 bg-white px-2.5 py-1.5 font-semibold text-navy-800 transition hover:border-teal-500 hover:bg-teal-50 disabled:opacity-40"
          >
            {k.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setHelp((h) => !h)}
          aria-expanded={help}
          aria-controls={`${id}-help`}
          className="ml-auto rounded-lg px-2.5 py-1.5 text-sm font-semibold text-teal-700 hover:bg-teal-50"
        >
          <span aria-hidden className="mr-1 inline-flex h-5 w-5 items-center justify-center rounded-full border border-current text-xs">?</span>
          Hogyan írjam be?
        </button>
      </div>
      {help && (
        <div id={`${id}-help`} className="mt-3 rounded-xl border border-teal-100 bg-teal-50/40 p-4">
          <AnswerGuide compact />
        </div>
      )}
    </>
  );
}

/** Answer field with the math keyboard and a live KaTeX preview (a grid when the answer is a matrix). */
export function AnswerInput({
  id,
  value,
  onChange,
  shape = { kind: "number" },
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  shape?: AnswerShape;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => renderTyped(value)[0] ?? "", [value]);

  if (shape.kind === "matrix")
    return <MatrixInput id={id} value={value} onChange={onChange} rows={shape.rows} cols={shape.cols} disabled={disabled} />;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-navy-800">
        Válaszod
      </label>
      <input
        ref={ref}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        className="input font-mono text-lg"
      />
      <MathKeys id={id} target={ref} value={value} onChange={onChange} disabled={disabled} />
      <div className="mt-2 min-h-8 text-sm text-muted" aria-live="polite">
        {preview && (
          <>
            Így értjük: <span className="ml-1 text-base text-ink" dangerouslySetInnerHTML={{ __html: preview }} />
          </>
        )}
      </div>
    </div>
  );
}

/**
 * For "Igazold, hogy…" tasks: the student writes the derivation, one step per line,
 * with the same keys; each line is shown rendered as they type.
 */
export function DerivationInput({ id, value, onChange, disabled }: { id: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const lines = useMemo(() => renderTyped(value), [value]);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-navy-800">
        Levezetésed – lépésenként, soronként egy lépés
      </label>
      <textarea
        ref={ref}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        rows={6}
        spellCheck={false}
        className="input font-mono text-base leading-relaxed"
      />
      <MathKeys id={id} target={ref} value={value} onChange={onChange} disabled={disabled} />
      {lines.length > 0 && (
        <div className="mt-3 rounded-xl bg-paper px-4 py-3 text-ink" aria-live="polite">
          <p className="mb-1 text-xs text-muted">Így értjük:</p>
          {lines.map((html, k) => (
            <div key={k} className="py-0.5" dangerouslySetInnerHTML={{ __html: html }} />
          ))}
        </div>
      )}
    </div>
  );
}
