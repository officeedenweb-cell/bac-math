/** Helpers for working with RichText (text with `$...$` LaTeX segments). */
import type { RichText } from "../content/types";

interface Segment {
  math: boolean;
  text: string;
}

/** Splits `a $x$ b` into text/math segments. Handles `\$` escapes and `$$..$$`. */
export function segments(s: RichText): Segment[] {
  const out: Segment[] = [];
  let i = 0;
  let buf = "";
  let math = false;
  while (i < s.length) {
    if (s[i] === "\\" && s[i + 1] === "$") {
      buf += "\\$";
      i += 2;
      continue;
    }
    if (s[i] === "$") {
      const display = s[i + 1] === "$";
      if (buf) out.push({ math, text: buf });
      buf = "";
      math = !math;
      i += display ? 2 : 1;
      continue;
    }
    buf += s[i++];
  }
  if (buf) out.push({ math, text: buf });
  return out;
}

const join = (segs: Segment[]) => segs.map((g) => (g.math ? `$${g.text.trim()}$` : g.text)).join("");

/** Splits a LaTeX string on top-level commas (not inside braces or \left..\right). */
function splitLatexOnCommas(latex: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let buf = "";
  for (let i = 0; i < latex.length; i++) {
    if (latex.startsWith("\\left", i)) depth++;
    if (latex.startsWith("\\right", i)) depth--;
    const c = latex[i];
    if (c === "{") depth++;
    if (c === "}") depth--;
    if (c === "," && depth === 0) {
      parts.push(buf);
      buf = "";
      continue;
    }
    buf += c;
  }
  parts.push(buf);
  return parts.map((p) => p.replace(/^(\\ |\\quad|\s)+|(\\ |\\quad|\s)+$/g, ""));
}

/** "0, 2, $\sqrt{10}$" / "$6\sqrt3,\ 6,\ 3$" -> list of RichText answers. */
export function splitRichList(s: RichText): RichText[] {
  const items: Segment[][] = [[]];
  for (const seg of segments(s)) {
    const pieces = seg.math ? splitLatexOnCommas(seg.text) : seg.text.split(/[,;]/);
    pieces.forEach((p, idx) => {
      if (idx > 0) items.push([]);
      if (p.trim()) items[items.length - 1].push({ math: seg.math, text: p });
    });
  }
  return items.map((segs) => normalizeAnswer(join(segs))).filter(Boolean);
}

/** Plain numeric answers become math so they render consistently: "-17/5" -> $-\frac{17}{5}$. */
export function normalizeAnswer(s: RichText): RichText {
  const t = s.replace(/\s+/g, " ").trim().replace(/[.;]$/, "").trim();
  const frac = t.match(/^([-+−]?)\s*(\d+)\s*\/\s*(\d+)$/);
  if (frac) return `$${frac[1] ? "-" : ""}\\frac{${frac[2]}}{${frac[3]}}$`;
  if (/^[-+−]?\d+([.,]\d+)?$/.test(t)) return `$${t.replace("−", "-").replace(",", "{,}")}$`;
  return t;
}

/** Removes leading numbering like "1.", "1)", "1. kérdés:", "3. Feladat (Cím)". */
export function stripNumbering(s: RichText): RichText {
  return s
    .replace(/^\s*\d+\s*[.)]\s*(feladat|kérdés)\s*(\([^)]*\))?\s*:?\s*/i, "")
    .replace(/^\s*\d+\s*[.)]\s*/, "")
    .trim();
}

/** Compares answers ignoring whitespace and math delimiters (for duplicate detection). */
export const answerKey = (s: RichText) => s.replace(/[\s$]|\\ |\\quad/g, "").toLowerCase();

/**
 * KaTeX cannot render math commands inside \text{…} ("\text{f : \mathbb{R} → R}" – a Word
 * equation's "normal text" run, or a pasted formula): such a \text{…} is rendered as math.
 * Plain words in \text{…} ("és", "ha") stay text.
 */
export function fixTextMath(latex: string): string {
  let out = "";
  let i = 0;
  while (i < latex.length) {
    const at = latex.indexOf("\\text{", i);
    if (at < 0) break;
    // Find the matching closing brace.
    let depth = 0;
    let end = at + 5;
    for (; end < latex.length; end++) {
      if (latex[end] === "\\") {
        end++;
        continue;
      }
      if (latex[end] === "{") depth++;
      else if (latex[end] === "}" && --depth === 0) break;
    }
    const inner = latex.slice(at + 6, end);
    // A math-only command inside (\mathbb, \frac, \to, \in …), but not text escapes like \textbackslash, \%, \{.
    const hasMath = /\\(?!text)[A-Za-z]+/.test(inner);
    out += latex.slice(i, at) + (hasMath ? `{${inner}}` : latex.slice(at, end + 1));
    i = end + 1;
  }
  return out + latex.slice(i);
}
