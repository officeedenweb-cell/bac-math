/**
 * Turns what a student types ("3√3", "2/45", "2^(x+1)", "AB = BC = 10") into
 * LaTeX for a live preview, so they can see how the answer is understood.
 * Display only — checking is done by lib/answers/check.ts.
 */

/** Function names shown upright (\\ln x, \\sin x); "sinx" is read as sin x. */
const FUNCS = /^(arcsin|arccos|arctg|sin|cos|ctg|tg|ln|lg|log)/;

/** Reads a balanced (...) group starting at s[i] === "(". Returns [inner, endIndex]. */
function readParens(s: string, i: number): [string, number] {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "(") depth++;
    else if (s[j] === ")" && --depth === 0) return [s.slice(i + 1, j), j + 1];
  }
  return [s.slice(i + 1), s.length];
}

/** An operand for √, ^ or /: a (...) group, a number, a name, or π. */
function readOperand(s: string, i: number): [string, number] {
  if (s[i] === "(") {
    const [inner, end] = readParens(s, i);
    return [convert(inner), end];
  }
  if (s[i] === "√") {
    const [arg, end] = readOperand(s, i + 1);
    return [`\\sqrt{${arg}}`, end];
  }
  const fn = FUNCS.exec(s.slice(i));
  if (fn) return [`\\${fn[1] === "tg" || fn[1] === "ctg" || fn[1] === "arctg" ? `operatorname{${fn[1]}}` : fn[1]} `, i + fn[1].length];
  const m = s.slice(i).match(/^(\d+(?:[.,]\d+)?|π|[A-Za-z]\w*)/);
  if (m) return [m[1] === "π" ? "\\pi" : m[1].replace(",", "{,}"), i + m[1].length];
  return ["", i];
}

function convert(s: string): string {
  let out = "";
  let i = 0;
  // Pending numerator for "/": the last operand we emitted.
  let lastStart = -1;
  while (i < s.length) {
    const c = s[i];
    if (c === "√" || c === "(" || /[\dπA-Za-z]/.test(c)) {
      const [op, end] = readOperand(s, i);
      if (!op && end === i) {
        out += c;
        i++;
        continue;
      }
      lastStart = out.length;
      out += c === "(" ? `\\left(${op}\\right)` : op;
      i = end;
      continue;
    }
    if (c === "^") {
      const [exp, end] = readOperand(s, i + 1);
      out += `^{${exp}}`;
      i = end;
      continue;
    }
    if (c === "/" && lastStart >= 0) {
      const num = out.slice(lastStart).replace(/^\\left\((.*)\\right\)$/, "$1");
      let j = i + 1;
      while (s[j] === " ") j++;
      let [den, end] = readOperand(s, j);
      // A power binds tighter than "/": xe^x/(x+1)^2 has (x+1)² below the line.
      if (s[end] === "^") {
        const [exp, after] = readOperand(s, end + 1);
        den = `${s[j] === "(" ? `\\left(${den}\\right)` : den}^{${exp}}`;
        end = after;
      }
      out = `${out.slice(0, lastStart)}\\frac{${num}}{${den}}`;
      i = end;
      continue;
    }
    if (c === "*" || c === "·") out += "\\cdot ";
    else if (c === ";") out += ";\\ ";
    else if (c === "{") out += "\\{";
    else if (c === "}") out += "\\}";
    else if (c === "∪") out += "\\cup ";
    else if (c === "∞") out += "\\infty ";
    else if (c === "∅") out += "\\emptyset ";
    else if (c === "≥") out += "\\ge ";
    else if (c === "≤") out += "\\le ";
    else if (c === " ") out += " ";
    else if ("{}\\$%#&_~".includes(c)) out += "";
    else out += c;
    lastStart = c === " " ? lastStart : -1;
    i++;
  }
  return out;
}

export function typedToLatex(input: string): string {
  // Students who know LaTeX may type it ("$\frac{2}{45}$"): show it as written, without the $ signs.
  if (input.includes("\\")) return input.replace(/\$/g, "").trim();
  return convert(input.replace(/sqrt/gi, "√").replace(/\bpi\b/gi, "π").replace(/[−–]/g, "-").trim());
}
