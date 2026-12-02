/**
 * Renders RichText: plain text with `$inline$` and `$$display$$` LaTeX (KaTeX).
 * No "use client": works in server components (static HTML) and client components.
 */
import katex from "katex";
import { Fragment } from "react";
import { fixTextMath, segments } from "@/lib/docx/rich";
import type { RichText } from "@/lib/content/types";

function renderMath(latex: string, display: boolean) {
  return katex.renderToString(fixTextMath(latex), { displayMode: display, throwOnError: false, strict: "ignore", output: "html" });
}

/** Splits on `$$..$$` first so display math is detected, then inline segments. */
function parts(text: string) {
  const out: { kind: "text" | "inline" | "display"; value: string }[] = [];
  text.split(/(\$\$[^$]+\$\$)/g).forEach((chunk) => {
    if (/^\$\$[^$]+\$\$$/.test(chunk)) out.push({ kind: "display", value: chunk.slice(2, -2) });
    else for (const s of segments(chunk)) out.push({ kind: s.math ? "inline" : "text", value: s.text });
  });
  return out;
}

/**
 * `large`: render inline math in display style (full-size fractions) — for short
 * answers and quiz options where a tiny 2/45 would be hard to read.
 */
export function MathText({ text, className, large }: { text: RichText; className?: string; large?: boolean }) {
  const lines = text.split("\n");
  return (
    <span className={className}>
      {lines.map((line, li) => (
        <Fragment key={li}>
          {li > 0 && <br />}
          {parts(line).map((p, i) =>
            p.kind === "text" ? (
              <Fragment key={i}>{p.value.replace(/\\\$/g, "$")}</Fragment>
            ) : (
              <span
                key={i}
                // Inline style (not a Tailwind class): this component also renders inside the Payload admin, which has no Tailwind.
                style={p.kind === "display" ? { display: "block" } : undefined}
                dangerouslySetInnerHTML={{
                  __html: renderMath(large && p.kind === "inline" ? `\\displaystyle ${p.value}` : p.value, p.kind === "display"),
                }}
              />
            ),
          )}
        </Fragment>
      ))}
    </span>
  );
}
