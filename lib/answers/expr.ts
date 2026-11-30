/**
 * A small expression parser/evaluator for answers that are not plain numbers:
 * functions of x (4x + 3, (x+2)e^x/(x+1)^2, ln(x^2+1) + 4), with the
 * integration constant C, e, π and the usual functions (sin, cos, tg, ctg,
 * ln, lg, log_b, √, arctg …).
 *
 * Input is plain text (what check.ts makes of typed input or LaTeX).
 * Two answers are compared by evaluating both at many sample points, so any
 * equivalent form counts: 4x + 3 = 3 + 4x = 2(2x + 1,5).
 */

/** Values of the variables: x (and y for line equations, i/j for vectors), and C. */
export type Env = Record<string, number>;
export type Fn = (env: Env) => number;

export interface ParsedExpr {
  f: Fn;
  /** Uses the variable x. */
  hasX: boolean;
  /** Uses the integration constant C. */
  hasC: boolean;
  /** Every variable it uses (x, y, i, j, C). */
  vars: Set<string>;
}

const FUNCS: Record<string, (v: number) => number> = {
  arcsin: Math.asin,
  arccos: Math.acos,
  arcctg: (v) => Math.PI / 2 - Math.atan(v),
  arctg: Math.atan,
  arctan: Math.atan,
  sin: Math.sin,
  cos: Math.cos,
  ctg: (v) => 1 / Math.tan(v),
  cot: (v) => 1 / Math.tan(v),
  tg: Math.tan,
  tan: Math.tan,
  ln: Math.log,
  lg: Math.log10,
  log: Math.log10,
  exp: Math.exp,
  sqrt: Math.sqrt,
};
// Longest names first, so "arctg" wins over "tg" and "ctg" over "C".
const FUNC_NAMES = Object.keys(FUNCS).sort((a, b) => b.length - a.length);

type Tok = { t: "num"; v: number } | { t: "id"; v: string } | { t: "fn"; v: string } | { t: "op"; v: string };

/** Variables an expression may use besides x: y (line equations), i and j (vectors). */
export type ExtraVar = "y" | "i" | "j";

function tokenize(s: string, lenient: boolean, extra: readonly ExtraVar[]): Tok[] | null {
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    const num = /^(\d+(?:\.\d+)?|\.\d+)/.exec(s.slice(i));
    if (num) {
      out.push({ t: "num", v: parseFloat(num[1]) });
      i += num[1].length;
      continue;
    }
    if (/[A-Za-z]/.test(c)) {
      const fn = FUNC_NAMES.find((n) => s.startsWith(n, i));
      if (fn) {
        out.push({ t: "fn", v: fn });
        i += fn.length;
        continue;
      }
      if (c === "x" || c === "e" || c === "C") out.push({ t: "id", v: c });
      else if (c === "X") out.push({ t: "id", v: "x" }); // polynomials are written in X
      else if ((extra as readonly string[]).includes(c)) out.push({ t: "id", v: c });
      else if (c === "c" && lenient) out.push({ t: "id", v: "C" }); // a student may write "+ c"
      else return null; // any other letter: not an expression we can check
      i++;
      continue;
    }
    if (c === "π") out.push({ t: "id", v: "π" });
    else if (c === "∞") out.push({ t: "num", v: Infinity });
    else if ("+-*/^()√_".includes(c)) out.push({ t: "op", v: c });
    else return null;
    i++;
  }
  return out;
}

class ParseError extends Error {}

/** Parses an expression. Returns null when it is not a well-formed expression of x / C. */
export function parseExpr(input: string, lenient = false, extra: readonly ExtraVar[] = []): ParsedExpr | null {
  const tokens = tokenize(input, lenient, extra);
  const vars = new Set<string>();
  if (!tokens?.length) return null;
  const toks: Tok[] = tokens;
  let p = 0;
  let hasX = false;
  let hasC = false;
  const peek = () => toks[p];
  const isOp = (v: string, t = peek()) => t?.t === "op" && t.v === v;
  const startsPrimary = (t = peek()) => !!t && (t.t === "num" || t.t === "id" || t.t === "fn" || isOp("(", t) || isOp("√", t));

  function sum(): Fn {
    let f = product();
    while (isOp("+") || isOp("-")) {
      const op = (toks[p++] as { v: string }).v;
      const a = f;
      const b = product();
      f = op === "+" ? (e) => a(e) + b(e) : (e) => a(e) - b(e);
    }
    return f;
  }
  function product(): Fn {
    let f = unary();
    for (;;) {
      if (isOp("*") || isOp("/")) {
        const op = (toks[p++] as { v: string }).v;
        const a = f;
        const b = unary();
        f = op === "*" ? (e) => a(e) * b(e) : (e) => a(e) / b(e);
      } else if (startsPrimary()) {
        // Implicit multiplication: 4x, 2xe^x, x ln x, 3√3.
        const a = f;
        const b = power();
        f = (e) => a(e) * b(e);
      } else return f;
    }
  }
  function unary(): Fn {
    if (isOp("-")) {
      p++;
      const a = unary();
      return (e) => -a(e);
    }
    if (isOp("+")) {
      p++;
      return unary();
    }
    return power();
  }
  function power(): Fn {
    const base = primary();
    if (isOp("^")) {
      p++;
      const exp = unary(); // right-associative: e^x^2 = e^(x^2)
      return (e) => Math.pow(base(e), exp(e));
    }
    return base;
  }
  function primary(): Fn {
    const t = toks[p++];
    if (!t) throw new ParseError();
    if (t.t === "num") return () => t.v;
    if (t.t === "id") {
      if (t.v === "e" || t.v === "π") {
        const k = t.v === "e" ? Math.E : Math.PI;
        return () => k;
      }
      const name = t.v;
      vars.add(name);
      if (name === "x") hasX = true;
      if (name === "C") hasC = true;
      return (e) => e[name] ?? 0;
    }
    if (t.t === "op" && t.v === "(") {
      const f = sum();
      if (!isOp(")")) throw new ParseError();
      p++;
      return f;
    }
    if (t.t === "op" && t.v === "√") {
      const a = power();
      return (e) => Math.sqrt(a(e));
    }
    if (t.t === "fn") return fnCall(t.v);
    throw new ParseError();
  }
  /** sin x, sin(2x), sin 2x, cos² x (cos^2 x), ln(x + 1), log_2 x. */
  function fnCall(name: string): Fn {
    let base: Fn | null = null;
    if (name === "log" && isOp("_")) {
      p++;
      base = primary();
    }
    let exp: Fn | null = null;
    if (isOp("^")) {
      p++;
      exp = unary();
    }
    let arg: Fn;
    if (isOp("(")) arg = primary();
    else {
      // Without brackets the argument runs until the next operator or function: sin 2x · cos x.
      arg = power();
      while (startsPrimary() && peek()?.t !== "fn") {
        const a = arg;
        const b = power();
        arg = (e) => a(e) * b(e);
      }
    }
    const fn = FUNCS[name];
    const b = base;
    const applied: Fn = b ? (e) => Math.log(arg(e)) / Math.log(b(e)) : (e) => fn(arg(e));
    const ex = exp;
    return ex ? (e) => Math.pow(applied(e), ex(e)) : applied;
  }

  try {
    const f = sum();
    if (p !== toks.length) return null;
    return { f, hasX, hasC, vars };
  } catch (e) {
    if (e instanceof ParseError) return null;
    throw e;
  }
}

/* ---------------- comparing by sampling ---------------- */

// Non-integer points, so poles at 0, ±1, ±2 … do not hide everything.
const XS = [0.37, 0.81, 1.23, 1.71, 2.29, 2.93, 3.47, 4.13, -0.43, -0.77, -1.37, -2.21, 0.13, 5.61];
const CS = [0.7, 1.9, -1.3, 2.6, -0.4, 3.3, 1.1, -2.7, 0.2, 4.4, -1.8, 2.2, -3.1, 0.9];
const YS = [1.3, -0.6, 2.7, 0.45, -1.9, 3.8, -2.4, 0.95, 1.55, -0.15, 2.05, -3.3, 4.6, 0.3];

const near = (a: number, b: number) => Math.abs(a - b) <= 1e-8 * Math.max(1, Math.abs(a), Math.abs(b));

/** f ≡ g on the common domain (at least 3 shared sample points). */
export function sameFunction(f: Fn, g: Fn, withC = true): boolean {
  let shared = 0;
  for (let i = 0; i < XS.length; i++) {
    const env = { x: XS[i], y: YS[i], C: withC ? CS[i] : 0 };
    const a = f(env);
    const b = g(env);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (!near(a, b)) return false;
    shared++;
  }
  return shared >= 3;
}

/** f = λ·g for one positive constant λ (for inequalities: e^x − x − 1 ≥ 0 ⇔ 2e^x − 2x − 2 ≥ 0). */
export function positiveMultiple(f: Fn, g: Fn): boolean {
  let ratio: number | null = null;
  let shared = 0;
  for (let i = 0; i < XS.length; i++) {
    const env = { x: XS[i], C: 0 };
    const a = f(env);
    const b = g(env);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (Math.abs(b) < 1e-12) {
      if (Math.abs(a) > 1e-9) return false;
      continue;
    }
    const r = a / b;
    if (ratio === null) ratio = r;
    else if (!near(r, ratio)) return false;
    shared++;
  }
  return shared >= 3 && ratio !== null && ratio > 0;
}

/** f = λ·g for one constant λ ≠ 0, over x and y (line equations: 2x − y + 1 = 0 ⇔ y = 2x + 1). */
export function nonzeroMultiple(f: Fn, g: Fn): boolean {
  let ratio: number | null = null;
  let shared = 0;
  for (let i = 0; i < XS.length; i++) {
    const env = { x: XS[i], y: YS[i], C: 0 };
    const a = f(env);
    const b = g(env);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (Math.abs(b) < 1e-12) {
      if (Math.abs(a) > 1e-9) return false;
      continue;
    }
    const r = a / b;
    if (ratio === null) ratio = r;
    else if (!near(r, ratio)) return false;
    shared++;
  }
  return shared >= 3 && ratio !== null && Math.abs(ratio) > 1e-12;
}

/** The coefficients of a linear expression in i and j (a vector a·i + b·j), or null if it is not linear. */
export function vectorCoefficients(f: Fn): [number, number] | null {
  const at = (i: number, j: number) => f({ i, j, x: 0, y: 0, C: 0 });
  const c0 = at(0, 0);
  const a = at(1, 0) - c0;
  const b = at(0, 1) - c0;
  if (![c0, a, b].every(Number.isFinite) || Math.abs(c0) > 1e-9) return null;
  if (!near(at(2.3, -1.7), 2.3 * a - 1.7 * b)) return null;
  return [a, b];
}
