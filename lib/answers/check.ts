/**
 * Checks a typed test answer against the accepted answers.
 *
 * Supported answer shapes (both for the teacher's accepted answers and the student's input):
 *   - numbers / numeric expressions:  -35   2/45   0,5   3√3   √27   π/2   2^3   (LaTeX too: \frac{2}{45})
 *   - lists of solutions, separated by ";":  1; 2   (order does not matter)
 *   - equalities ("Igazold, hogy…"):  AB = BC = 10
 *       segment names are order-insensitive (BA = AB), terms are order-insensitive,
 *       surrounding words are ignored for the student ("Igazolva (AB = BC = 10)").
 *   - expressions of x (parts II–III):  4x + 3   f'(x) = (x+2)e^x/(x+1)^2   y = x + 1
 *       compared by value at many points, so any equivalent form counts;
 *       the label before "=" (f(x), F(x), y, det(A(x))) is optional
 *   - indefinite integrals:  x^2/e + C   (a missing + C is wrong, with a note saying why)
 *   - inequalities:  e^x - x ≥ 1   (e^x ≥ x + 1 is the same)
 *   - matrices:  \begin{pmatrix}…\end{pmatrix}  (the student fills in a grid)
 *   - solution sets:  x ∈ {-3, 2}   S = {1/8, 2}   ∅   x1 = 2; x2 = -4
 *   - intervals:  (-∞, 7/2]   (0, 1) ∪ [2, +∞)   ℝ   (limits too: +∞)
 *   - points, systems, vectors:  A(2, 3)   (x, y, z) = (1, 2, 3)   v = 2i - 3j
 *   - lines in any form:  y = 2x + 1  ⇔  2x - y + 1 = 0;  polynomials in X (X^2 - 2X + 4)
 *
 * Numbers are compared by value, exactly (no rounding): 3√3 = √27, 0,5 = 1/2.
 */
import type { RichText } from "../content/types";
import { nonzeroMultiple, parseExpr, positiveMultiple, sameFunction, vectorCoefficients, type ExtraVar, type Fn, type ParsedExpr } from "./expr";

type Term = { num: number } | { name: string };
/** One piece of an interval answer; ±Infinity for an open end. */
export type Segment = { lo: number; hi: number; loClosed: boolean; hiClosed: boolean };
export type ParsedAnswer =
  /** Numbers; a list is a solution set ({1, 2}, 1; 2, ∅ = []). `ordered` when written as x = 1, y = 2. */
  | { kind: "values"; values: number[]; ordered?: boolean }
  | { kind: "relation"; terms: Term[] }
  /** A function of x or a constant expression (ln 7, 4x + 3, F(x) = e^x + C): the label before "=" is dropped. */
  | { kind: "expr"; expr: ParsedExpr; line?: Fn }
  /** Intervals and their unions: (−∞, 7/2], (0, 1) ∪ [2, 3), ℝ. `pairLike`: "(a, b)" may also be a point. */
  | { kind: "interval"; parts: Segment[]; pairLike?: boolean }
  /** A point, a solution of a system or a vector: A(2, 3), (x, y, z) = (1, 2, 3), 2i + 3j. */
  | { kind: "tuple"; items: number[]; vector?: boolean }
  /** A line in any form: 2x − y + 1 = 0 (stored as g(x, y) = 0). */
  | { kind: "line"; g: Fn }
  /** An inequality, stored as g(x) ≥ 0 (or > 0 when strict). */
  | { kind: "ineq"; g: ParsedExpr; strict: boolean }
  | { kind: "matrix"; cells: ParsedExpr[][] };

/* ---------------- LaTeX / typed input -> plain expression ---------------- */

function latexToPlain(s: string): string {
  let i = 0;
  const out: string[] = [];
  const group = (): string => {
    while (s[i] === " ") i++;
    if (s[i] !== "{") return s[i++] ?? "";
    let depth = 0;
    const start = i + 1;
    for (; i < s.length; i++) {
      if (s[i] === "{") depth++;
      else if (s[i] === "}" && --depth === 0) break;
    }
    const inner = s.slice(start, i);
    i++;
    return latexToPlain(inner);
  };
  while (i < s.length) {
    const c = s[i];
    if (c === "\\") {
      i++;
      let cmd = "";
      if (/[A-Za-z]/.test(s[i] ?? "")) while (/[A-Za-z]/.test(s[i] ?? "")) cmd += s[i++];
      else cmd = s[i++] ?? "";
      switch (cmd) {
        case "frac":
        case "dfrac":
        case "tfrac": {
          const a = group();
          const b = group();
          out.push(`((${a})/(${b}))`);
          break;
        }
        case "sqrt": {
          let deg = "";
          if (s[i] === "[") {
            const end = s.indexOf("]", i);
            deg = s.slice(i + 1, end);
            i = end + 1;
          }
          const x = group();
          out.push(deg ? `((${x})^(1/(${latexToPlain(deg)})))` : `√(${x})`);
          break;
        }
        case "pi":
          out.push("π");
          break;
        case "cdot":
        case "times":
          out.push("*");
          break;
        case "div":
          out.push("/");
          break;
        case "text":
        case "mathrm":
        case "mathbb":
        case "operatorname":
          out.push(` ${group()} `);
          break;
        case "sin":
        case "cos":
        case "tg":
        case "tan":
        case "ctg":
        case "cot":
        case "ln":
        case "lg":
        case "log":
        case "exp":
        case "arcsin":
        case "arccos":
        case "arctg":
        case "arctan":
        case "arcctg":
        case "det":
        case "lim":
          out.push(` ${cmd} `);
          break;
        case "in":
          out.push("∈");
          break;
        case "cup":
          out.push("∪");
          break;
        case "infty":
          out.push("∞");
          break;
        case "emptyset":
        case "varnothing":
          out.push("∅");
          break;
        case "vec":
        case "overrightarrow":
          out.push(group());
          break;
        case "ge":
        case "geq":
          out.push("≥");
          break;
        case "le":
        case "leq":
          out.push("≤");
          break;
        case "gt":
          out.push(">");
          break;
        case "lt":
          out.push("<");
          break;
        case "{":
          out.push("⦃"); // a set brace, not a group
          break;
        case "}":
          out.push("⦄");
          break;
        default:
          out.push(" "); // \left \right \quad \, \  and unknown commands
      }
      continue;
    }
    if (c === "{") out.push("(");
    else if (c === "}") out.push(")");
    else if (c !== "$") out.push(c);
    i++;
  }
  return out.join("");
}

function normalize(input: string, lenient: boolean, decimalComma = true): string {
  // Typed (not LaTeX) braces are set braces: {1; 2}.
  const typed = /[\\$]|[_^]\{/.test(input) ? input : input.replace(/\{/g, "⦃").replace(/\}/g, "⦄");
  let s = latexToPlain(typed)
    .replace(/[−–]/g, "-")
    .replace(/[·⋅×]/g, "*")
    .replace(/÷/g, "/")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(decimalComma ? /(\d),(\d)/g : /$^/g, "$1.$2") // decimal comma (not inside sets / intervals: "(0,4]")
    .replace(/\bsqrt\b/gi, "√")
    .replace(/\bpi\b/gi, "π");
  if (lenient) {
    // Units and words the student may add: "15 cm", "Igazolva (AB = BC = 10)".
    s = s.replace(/\b(mm|cm|dm|km|m)(\^[23])?(?![A-Za-z])/g, " ");
    s = s.replace(/[\p{L}]*\p{Ll}[\p{L}]*/gu, (w) => (w === "π" || w.length < 2 ? w : " "));
  }
  return s.replace(/\s+/g, " ").trim();
}

/* ---------------- tiny numeric evaluator ---------------- */

function evaluate(expr: string): number | null {
  const tokens = expr.match(/\d+(?:\.\d+)?|\.\d+|[π√+\-*/^()]|\S/g) ?? [];
  let p = 0;
  const peek = () => tokens[p];
  const startsPrimary = (t?: string) => !!t && (/^[\d.]/.test(t) || t === "π" || t === "√" || t === "(");

  function primary(): number {
    const t = tokens[p++];
    if (t === undefined) throw 0;
    if (/^[\d.]/.test(t)) return parseFloat(t);
    if (t === "π") return Math.PI;
    if (t === "√") {
      const v = power();
      if (v < 0) throw 0;
      return Math.sqrt(v);
    }
    if (t === "(") {
      const v = sum();
      if (tokens[p++] !== ")") throw 0;
      return v;
    }
    throw 0;
  }
  function power(): number {
    const base = primary();
    if (peek() === "^") {
      p++;
      return Math.pow(base, unary());
    }
    return base;
  }
  function unary(): number {
    if (peek() === "-") {
      p++;
      return -unary();
    }
    if (peek() === "+") {
      p++;
      return unary();
    }
    return power();
  }
  function product(): number {
    let v = unary();
    for (;;) {
      const t = peek();
      if (t === "*" || t === "/") {
        p++;
        const r = unary();
        v = t === "*" ? v * r : v / r;
      } else if (startsPrimary(t)) v *= power(); // implicit: 3√3, 2π, 2(1+1)
      else return v;
    }
  }
  function sum(): number {
    let v = product();
    while (peek() === "+" || peek() === "-") {
      const t = tokens[p++];
      const r = product();
      v = t === "+" ? v + r : v - r;
    }
    return v;
  }
  try {
    if (!tokens.length) return null;
    const v = sum();
    return p === tokens.length && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/* ---------------- parsing answers ---------------- */

const stripParens = (s: string) => {
  let t = s.trim();
  while (t.startsWith("(") && t.endsWith(")") && evaluate(t) === null) t = t.slice(1, -1).trim();
  return t;
};

/** Point/segment/angle names compare order-insensitively: BA = AB, CBA = ABC. */
const canonicalName = (n: string) => {
  if (/^[A-Z]{2}$/.test(n)) return [...n].sort().join("");
  if (/^[A-Z]{3}$/.test(n)) return [n, [...n].reverse().join("")].sort()[0];
  return n;
};

function term(s: string): Term | null {
  const t = stripParens(s);
  const v = evaluate(t);
  if (v !== null) return { num: v };
  // Names: points/segments/angles (A, AB, ABC) or simple variables with an index (x, a12 from a_{12}, T).
  const name = t.replace(/[\s_{}()]/g, "");
  // "ln3" is ln 3, not a name.
  if (/^(ln|lg|log|sin|cos|tg|ctg|tan|lim)/.test(name)) return null;
  return /^[A-Za-z][A-Za-z0-9]{0,3}$/.test(name) ? { name: canonicalName(name) } : null;
}

/* ---------------- expressions, inequalities, matrices ---------------- */

/** Answer labels that may stand before "=": y, f(x), f'(x), F(x), g(x), q, det(A(x)), lim …, B, A^(-1). */
const LABEL = /^\s*([A-Za-z]'*\s*(\(\s*[xX]\s*\))?|det\s*\(.*\)|lim(?![a-z]).*|[A-Z](\^\(?-1\)?)?)\s*$/;
const MATRIX = /\\begin\{([pbvV]?matrix)\}([\s\S]*?)\\end\{\1\}/;

function exprOf(raw: string, lenient: boolean, extra: ExtraVar[] = []): ParsedExpr | null {
  const plain = normalize(raw, false)
    .replace(/\(\s*(arcsin|arccos|arcctg|arctg|arctan|sin|cos|ctg|cot|tg|tan|ln|lg|log)\s*\)\s*\^/g, "$1^") // {\cos}^{2}x → cos^2 x
    .replace(/(\d)\s+(\d)/g, "$1*$2");
  return parseExpr(plain, lenient, extra);
}

/** Splits at the separators that are not inside brackets. */
function splitTop(s: string, seps: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const c of s) {
    if ("([⦃".includes(c)) depth++;
    else if (")]⦄".includes(c)) depth--;
    if (depth === 0 && seps.includes(c)) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

/** One number: 3, -1/2, (3 - √33)/4, ln 3, +∞. */
function numberOf(raw: string, lenient: boolean): number | null {
  const t = raw.trim();
  if (/^\+?\s*∞$/.test(t)) return Infinity;
  if (/^-\s*∞$/.test(t)) return -Infinity;
  const v = evaluate(stripParens(t));
  if (v !== null) return v;
  const e = exprOf(t, lenient);
  return e && !e.vars.size ? e.f({}) : null;
}
const numbersOf = (list: string[], lenient: boolean) => {
  const v = list.map((x) => numberOf(x, lenient));
  return v.every((x): x is number => x !== null && !Number.isNaN(x)) ? v : null;
};

/** Sets, intervals, points/systems, vectors, named value lists. `s` is normalized without the decimal comma rule. */
function parseStructured(s: string, raw: string, lenient: boolean): ParsedAnswer | null {
  if (/nincs\s+(valós\s+)?megoldás/i.test(raw)) return { kind: "values", values: [] };
  // What the answer is about: "x ∈", "m ∈", "S =", "Im f =".
  const body = s.replace(/^(?:[A-Za-z]\w*'?(?:\s*\(\s*x\s*\))?|Im\s*f|S)\s*(?:∈|=)\s*(?=[⦃∅([ℝ])/, "").trim();
  if (body === "∅" || /^⦃\s*⦄$/.test(body)) return { kind: "values", values: [] };
  // A limit at infinity: +∞, -∞, lim … = ∞.
  const inf = /^(?:lim(?![a-z]).*=\s*)?([+-]?)\s*∞$/.exec(body);
  if (inf) return { kind: "values", values: [inf[1] === "-" ? -Infinity : Infinity] };
  const set = /^⦃(.*)⦄$/.exec(body);
  if (set) {
    const values = numbersOf(splitTop(set[1], ",;"), lenient);
    return values ? { kind: "values", values } : null;
  }
  // Intervals, possibly a union; ℝ (or R) alone is the whole line.
  if (/^(ℝ|R)$/.test(body)) return { kind: "interval", parts: [{ lo: -Infinity, hi: Infinity, loClosed: false, hiClosed: false }] };
  const pieces = splitTop(body, "∪");
  const segs = pieces.map((p) => /^([([])(.*)([)\]])$/.exec(p));
  if (segs.every(Boolean)) {
    const parsed = segs.map((m) => {
      const ends = splitTop(m![2], ",;");
      return ends.length === 2 ? { open: m![1], close: m![3], ends: numbersOf(ends, lenient), n: 2 } : { open: m![1], close: m![3], ends: null, n: ends.length };
    });
    if (parsed.every((x) => x.ends)) {
      const parts = parsed.map((x) => ({ lo: x.ends![0], hi: x.ends![1], loClosed: x.open === "[", hiClosed: x.close === "]" }));
      if (parts.every((p) => p.lo < p.hi)) {
        const pairLike = pieces.length === 1 && parsed[0].open === "(" && parsed[0].close === ")";
        return { kind: "interval", parts: parts.sort((a, b) => a.lo - b.lo), ...(pairLike ? { pairLike } : {}) };
      }
    }
  }
  // A point / solution of a system: A(2, 3), D(1; 6), (x, y, z) = (1, 2, 3), (1, 2, 3).
  const sys = body.replace(/^\(\s*[a-z](?:\s*,\s*[a-z])+\s*\)\s*=\s*/, "");
  const tuple = /^([A-Z][A-Za-z0-9']*)?\s*\((.*)\)$/.exec(sys);
  if (tuple) {
    const items = splitTop(tuple[2], ",;");
    if (items.length >= 2) {
      const values = numbersOf(items, lenient);
      if (values) return { kind: "tuple", items: values };
    }
  }
  // x1 = 2; x2 = -4  /  x = 1, y = 2, z = 3
  const named = splitTop(body, ",;").map((p) => /^[A-Za-z][\w()₀-₉]*\s*=\s*(.+)$/.exec(p));
  if (named.length >= 2 && named.every(Boolean)) {
    const values = numbersOf(named.map((m) => m![1]), lenient);
    if (values) return { kind: "values", values, ordered: true };
  }
  // A vector: 2i + 3j, v = 2i - j, AB = -i + 4j.
  if (/(^|[^a-z])[ij]([^a-z]|$)/.test(body)) {
    const sides = body.split("=");
    const vec = sides.length === 2 && !/[ij]/.test(sides[0].replace(/[a-z]{2,}/g, "")) ? sides[1] : sides.length === 1 ? body : null;
    const e = vec ? exprOf(vec, lenient, ["i", "j"]) : null;
    if (e && e.vars.size && [...e.vars].every((v) => v === "i" || v === "j")) {
      const c = vectorCoefficients(e.f);
      if (c) return { kind: "tuple", items: c, vector: true };
    }
  }
  return null;
}

/** Answers the number parser cannot read: functions of x, inequalities, matrices, sets, intervals, points, lines. */
export function parseAdvanced(input: RichText, lenient = false): ParsedAnswer | null {
  const m = MATRIX.exec(input);
  if (m) {
    // Only a label may stand around the matrix: "B = (…)".
    const rest = input.replace(m[0], "").replace(/\$|\\left|\\right|\\|[()[\]|\s]/g, "");
    if (rest && !/^[A-Z](\^\{?-1\}?)?=$/.test(rest)) return null;
    const rows = m[2].split(/\\\\/).map((r) => r.split("&").map((c) => exprOf(c, lenient)));
    const width = rows[0]?.length ?? 0;
    if (!width || rows.some((r) => r.length !== width || r.some((c) => !c))) return null;
    return { kind: "matrix", cells: rows as ParsedExpr[][] };
  }
  const structured = parseStructured(normalize(input, false, false), input, lenient);
  if (structured) return structured;

  const s = normalize(input, false).replace(/>=/g, "≥").replace(/<=/g, "≤");
  const rel = s.match(/[≥≤<>]/g);
  if (rel) {
    if (rel.length !== 1 || s.includes("=")) return null;
    const op = rel[0];
    const [l, r] = s.split(op);
    const L = exprOf(l, lenient);
    const R = exprOf(r, lenient);
    if (!L || !R) return null;
    // Store as g ≥ 0: L ≥ R → L − R, L ≤ R → R − L.
    const [a, b] = op === "≥" || op === ">" ? [L, R] : [R, L];
    const g: ParsedExpr = { f: (e) => a.f(e) - b.f(e), hasX: L.hasX || R.hasX, hasC: false, vars: new Set([...L.vars, ...R.vars]) };
    return { kind: "ineq", g, strict: op === ">" || op === "<" };
  }
  const sides = s.split("=");
  let body = s;
  let isY = false;
  if (sides.length === 2) {
    if (LABEL.test(sides[0]) || /^\s*x\s*$/.test(sides[0])) {
      body = sides[1];
      isY = /^\s*y\s*$/.test(sides[0]);
    } else if (LABEL.test(sides[1])) {
      body = sides[0];
      isY = /^\s*y\s*$/.test(sides[1]);
    } else {
      // A line in general form: 2x - y + 1 = 0, x + 1 = 0.
      const L = exprOf(sides[0], lenient, ["y"]);
      const R = exprOf(sides[1], lenient, ["y"]);
      const vars = new Set([...(L?.vars ?? []), ...(R?.vars ?? [])]);
      if (L && R && vars.size && [...vars].every((v) => v === "x" || v === "y")) return { kind: "line", g: (e) => L.f(e) - R.f(e) };
      return null;
    }
  } else if (sides.length > 2) return null;
  const expr = exprOf(body, lenient);
  if (!expr) return null;
  // "x = ln 3" names the unknown; an expression of x after "x =" makes no sense.
  if (sides.length === 2 && /^\s*x\s*$/.test(sides[0]) && expr.hasX) return null;
  // "y = 2x + 1" is also a line: y − (2x + 1) = 0.
  return { kind: "expr", expr, ...(isY ? { line: (e: Record<string, number>) => (e.y ?? 0) - expr.f(e) } : {}) };
}

/**
 * Parses an answer. `lenient` (student input) ignores words and units;
 * strict mode (teacher's accepted answers) rejects them.
 */
export function parseAnswer(input: RichText, lenient = false): ParsedAnswer | null {
  return parseBasic(input, lenient) ?? parseAdvanced(input, lenient);
}

function parseBasic(input: RichText, lenient: boolean): ParsedAnswer | null {
  const s = stripParens(normalize(input, lenient));
  if (!s) return null;
  if (s.includes("=")) {
    const terms = s.split("=").map(term);
    if (terms.length < 2 || terms.some((t) => t === null)) return null;
    return { kind: "relation", terms: terms as Term[] };
  }
  const values = s.split(";").map((x) => evaluate(stripParens(x)));
  if (values.some((v) => v === null)) return null;
  return { kind: "values", values: values as number[] };
}

const close = (a: number, b: number) =>
  Number.isFinite(a) && Number.isFinite(b) ? Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)) : a === b;
const termEq = (a: Term, b: Term) =>
  "num" in a && "num" in b ? close(a.num, b.num) : "name" in a && "name" in b && a.name === b.name;

function sameMultiset<T>(a: T[], b: T[], eq: (x: T, y: T) => boolean) {
  if (a.length !== b.length) return false;
  const used = new Array(b.length).fill(false);
  return a.every((x) => {
    const k = b.findIndex((y, j) => !used[j] && eq(x, y));
    if (k < 0) return false;
    used[k] = true;
    return true;
  });
}

/** Why a nearly right answer was not accepted, shown to the student. */
export type AnswerNote = "missing-c";
export const ANSWER_NOTES: Record<AnswerNote, string> = {
  "missing-c": "A + C hiányzik: határozatlan integrálnál mindig írd ki az állandót (az érettségin pontlevonás jár érte).",
};
type Match = { ok: boolean; note?: AnswerNote };

/** A single number as an expression, so "4" and "ln(e^4)" can be compared. */
const asExpr = (a: ParsedAnswer): ParsedExpr | null =>
  a.kind === "expr"
    ? a.expr
    : a.kind === "values" && a.values.length === 1 && Number.isFinite(a.values[0])
      ? { f: () => a.values[0], hasX: false, hasC: false, vars: new Set() }
      : null;

const sameSegments = (a: Segment[], b: Segment[]) =>
  a.length === b.length &&
  a.every(
    (p, i) =>
      close(p.lo, b[i].lo) &&
      close(p.hi, b[i].hi) &&
      // The bracket at ±∞ does not matter; elsewhere it does: (0, 4] ≠ (0, 4).
      (!Number.isFinite(p.lo) || p.loClosed === b[i].loClosed) &&
      (!Number.isFinite(p.hi) || p.hiClosed === b[i].hiClosed),
  );

/** A line as g(x, y) = 0, from any answer that describes one: y = 2x + 1, 2x − y + 1 = 0, x = −1. */
function lineOf(a: ParsedAnswer): Fn | null {
  if (a.kind === "line") return a.g;
  if (a.kind === "expr" && a.line) return a.line;
  if (a.kind === "relation" && a.terms.length === 2) {
    const name = a.terms.find((t): t is { name: string } => "name" in t)?.name;
    const num = a.terms.find((t): t is { num: number } => "num" in t)?.num;
    if ((name === "x" || name === "y") && num !== undefined) return (e) => (e[name] ?? 0) - num;
  }
  return null;
}

function compareExpr(student: ParsedExpr, accepted: ParsedExpr): Match {
  if (accepted.hasC && !student.hasC) {
    // Right function, forgotten constant.
    return { ok: false, note: sameFunction(student.f, (e) => accepted.f({ ...e, C: 0 }), false) ? "missing-c" : undefined };
  }
  if (!accepted.hasC && student.hasC) return { ok: false };
  return { ok: sameFunction(student.f, accepted.f) };
}

function matches(student: ParsedAnswer, accepted: ParsedAnswer): Match {
  // Lines: any equivalent equation (y = 2x + 1 ⇔ 4x − 2y + 2 = 0).
  if (accepted.kind === "line" || student.kind === "line") {
    const a = lineOf(accepted);
    const b = lineOf(student);
    return { ok: !!a && !!b && nonzeroMultiple(b, a) };
  }
  if (accepted.kind === "interval") {
    if (student.kind === "interval") return { ok: sameSegments(student.parts, accepted.parts) };
    return { ok: false };
  }
  if (accepted.kind === "tuple") {
    // "(1, 2)" typed for a point reads as an open interval too.
    const items =
      student.kind === "tuple"
        ? student.items
        : student.kind === "interval" && student.pairLike
          ? [student.parts[0].lo, student.parts[0].hi]
          : student.kind === "values" && student.ordered
            ? student.values
            : null;
    return { ok: !!items && items.length === accepted.items.length && items.every((v, i) => close(v, accepted.items[i])) };
  }
  if (accepted.kind === "values" && accepted.ordered && student.kind === "tuple")
    return { ok: student.items.length === accepted.values.length && student.items.every((v, i) => close(v, accepted.values[i])) };
  if (accepted.kind === "matrix") {
    if (student.kind !== "matrix") return { ok: false };
    const a = accepted.cells;
    const b = student.cells;
    const sameShape = a.length === b.length && a.every((r, i) => r.length === b[i].length);
    return { ok: sameShape && a.every((r, i) => r.every((c, j) => sameFunction(b[i][j].f, c.f))) };
  }
  if (accepted.kind === "ineq") {
    return { ok: student.kind === "ineq" && student.strict === accepted.strict && positiveMultiple(student.g.f, accepted.g.f) };
  }
  if (accepted.kind === "expr") {
    const s = asExpr(student);
    return s ? compareExpr(s, accepted.expr) : { ok: false };
  }
  if (accepted.kind === "values") {
    let values = student.kind === "values" ? student.values : null;
    // "x = 2", "AB = √2", "a12 = -35" when the answer is just the number: take the value next to a single name.
    if (student.kind === "relation") {
      const names = student.terms.filter((t) => "name" in t);
      const nums = student.terms.filter((t): t is { num: number } => "num" in t);
      if (names.length === 1) values = nums.map((t) => t.num);
    }
    // A single value written as an expression: "ln(e^4)", "2·√2".
    if (!values && student.kind === "expr" && !student.expr.hasX && !student.expr.hasC && accepted.values.length === 1)
      return { ok: sameFunction(student.expr.f, () => accepted.values[0]) };
    return { ok: !!values && sameMultiset(values, accepted.values, close) };
  }
  if (student.kind !== "relation") {
    // Accepted "y = 1" / "x = 4": the bare value is the same answer.
    const names = accepted.terms.filter((t) => "name" in t);
    const nums = accepted.terms.filter((t): t is { num: number } => "num" in t);
    const value = asExpr(student);
    return { ok: names.length === 1 && nums.length === 1 && !!value && !value.hasX && !value.hasC && sameFunction(value.f, () => nums[0].num) };
  }
  // Same set of terms that are claimed equal (duplicates do not matter).
  const has = (list: Term[], t: Term) => list.some((u) => termEq(t, u));
  return { ok: accepted.terms.every((t) => has(student.terms, t)) && student.terms.every((t) => has(accepted.terms, t)) };
}

/** Checks a typed answer; `note` explains an almost-right answer (e.g. a missing + C). */
export function checkAnswerDetailed(studentInput: string, accepted: RichText[]): Match {
  // A student's input can read two ways ("ln 7" is 7 once words are dropped): try both.
  const candidates = [parseBasic(studentInput, true), parseAdvanced(studentInput, true)].filter((c): c is ParsedAnswer => !!c);
  let note: AnswerNote | undefined;
  for (const a of accepted) {
    const acc = parseAnswer(a);
    if (!acc) continue;
    for (const c of candidates) {
      const m = matches(c, acc);
      if (m.ok) return m;
      note ??= m.note;
    }
  }
  return { ok: false, note };
}

/** True if the student's typed answer matches any of the accepted answers. */
export function checkAnswer(studentInput: string, accepted: RichText[]): boolean {
  return checkAnswerDetailed(studentInput, accepted).ok;
}

/** What kind of input the item needs (the answer field adapts its keys and layout). */
export type AnswerShape = { kind: "number" } | { kind: "expr"; withC: boolean } | { kind: "ineq" } | { kind: "matrix"; rows: number; cols: number };

export function answerShape(accepted: RichText[]): AnswerShape {
  const first = accepted.map((a) => parseAnswer(a)).find(Boolean);
  if (first?.kind === "matrix") return { kind: "matrix", rows: first.cells.length, cols: first.cells[0].length };
  if (first?.kind === "ineq") return { kind: "ineq" };
  if (first?.kind === "expr" && (first.expr.hasX || first.expr.hasC)) return { kind: "expr", withC: first.expr.hasC };
  return { kind: "number" };
}

/** Placeholder hint for the input field, based on the accepted answer's shape. */
export function answerHint(accepted: RichText[]): string {
  const shape = answerShape(accepted);
  if (shape.kind === "matrix") return "Írd be a mátrix elemeit a rácsba (szám, tört vagy gyök, pl. -3, 1/2, √2).";
  if (shape.kind === "ineq") return "Írd be az egyenlőtlenséget, pl. e^x - x ≥ 1";
  if (shape.kind === "expr" && shape.withC) return "Írd be a végeredményt a + C-vel együtt, pl. x^2/e + C";
  if (shape.kind === "expr") return "Írd be a kifejezést x-szel, pl. 4x + 3 vagy y = 2x + 1 (az f(x) =, y = eleje elhagyható)";
  const first = accepted.map((a) => parseAnswer(a)).find(Boolean);
  if (first?.kind === "relation" && first.terms.filter((t) => "name" in t).length > 1) return "Írd be az igazolt egyenlőséget, pl. AB = BC = 10";
  if (first?.kind === "values" && first.values.length > 1) return "Több megoldás: pontosvesszővel válaszd el, pl. 1; 2";
  return "Csak a számot írd be, mértékegység nélkül";
}

/** What the system understood an accepted answer as (shown in the upload preview), or null if it cannot check it. */
export function answerKindLabel(answer: RichText): string | null {
  const a = parseAnswer(answer);
  if (!a) return null;
  switch (a.kind) {
    case "values":
      if (!a.values.length) return "üres halmaz (nincs megoldás)";
      if (a.values.length === 1) return Number.isFinite(a.values[0]) ? "szám" : "végtelen";
      return a.ordered ? "értékek sorrendben" : `megoldáshalmaz (${a.values.length} elem)`;
    case "relation":
      return "egyenlőség";
    case "expr":
      if (a.line) return "egyenes egyenlete";
      if (a.expr.hasC) return "primitív függvény + C";
      return a.expr.hasX ? "x-es kifejezés / függvény" : "szám";
    case "ineq":
      return "egyenlőtlenség";
    case "matrix":
      return `mátrix ${a.cells.length}×${a.cells[0].length}`;
    case "interval":
      return a.parts.length > 1 ? "intervallumok uniója" : "intervallum";
    case "tuple":
      if (a.vector) return "vektor";
      return a.items.length === 2 ? "pont / számpár" : `rendszer megoldása (${a.items.length} érték)`;
    case "line":
      return "egyenes egyenlete";
  }
}

/** "Levezetés" in the answer cell: a proof ("Arătați că…") the student writes out and assesses against the solution. */
export const isProofMarker = (s: string) =>
  /^(levezet[eé]s|bizony[ií]t[aá]s|[oö]n[eé]rt[eé]kel[eé]s)$/i.test(
    s
      .replace(/\$/g, "")
      .trim()
      .replace(/[.:!]$/, ""),
  );
