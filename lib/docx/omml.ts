/**
 * Office Math (OMML, the format of Word's equation editor) -> LaTeX.
 *
 * Covers the full set of OMML structures Word produces, not only the ones in
 * the current documents, so future teacher content does not silently degrade.
 */

type El = Element;

const children = (el: El): El[] => {
  const out: El[] = [];
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1) out.push(n as El);
  }
  return out;
};

const child = (el: El | null | undefined, name: string): El | null =>
  el ? children(el).find((c) => c.nodeName === name) ?? null : null;

/** Reads `<m:xxxPr><m:prop m:val="..."/></m:xxxPr>`. */
const prop = (el: El, prName: string, name: string): string | null => {
  const p = child(child(el, prName), name);
  if (!p) return null;
  return p.getAttribute("m:val");
};

/** Unicode -> LaTeX for characters that appear in math runs. */
const SYMBOLS: Record<string, string> = {
  "∈": "\\in ", "∉": "\\notin ", "→": "\\to ", "←": "\\leftarrow ", "⇒": "\\Rightarrow ",
  "⇔": "\\Leftrightarrow ", "↔": "\\leftrightarrow ", "∘": "\\circ ", "⋅": "\\cdot ",
  "∙": "\\cdot ", "·": "\\cdot ", "×": "\\times ", "÷": "\\div ", "±": "\\pm ", "∓": "\\mp ",
  "≤": "\\le ", "≥": "\\ge ", "≠": "\\neq ", "≈": "\\approx ", "≡": "\\equiv ",
  "∞": "\\infty ", "°": "^{\\circ}", "∡": "\\measuredangle ", "∠": "\\angle ",
  "∪": "\\cup ", "∩": "\\cap ", "⊂": "\\subset ", "⊆": "\\subseteq ", "⊃": "\\supset ",
  "∅": "\\emptyset ", "∀": "\\forall ", "∃": "\\exists ", "∆": "\\Delta ", "√": "\\sqrt{}",
  "²": "^{2}", "³": "^{3}", "¹": "^{1}", "⁻": "^{-}",
  "−": "-", "–": "-", "…": "\\ldots ", "⋯": "\\cdots ", "′": "'", "″": "''",
  "ℝ": "\\mathbb{R}", "ℕ": "\\mathbb{N}", "ℤ": "\\mathbb{Z}", "ℚ": "\\mathbb{Q}", "ℂ": "\\mathbb{C}",
  "α": "\\alpha ", "β": "\\beta ", "γ": "\\gamma ", "δ": "\\delta ", "ε": "\\varepsilon ",
  "θ": "\\theta ", "λ": "\\lambda ", "μ": "\\mu ", "π": "\\pi ", "ρ": "\\rho ", "σ": "\\sigma ",
  "φ": "\\varphi ", "ω": "\\omega ", "Δ": "\\Delta ", "Σ": "\\Sigma ", "Ω": "\\Omega ",
  "∥": "\\parallel ", "⊥": "\\perp ", "∼": "\\sim ", "≅": "\\cong ",
  "{": "\\{", "}": "\\}", "%": "\\%", "#": "\\#", "&": "\\&", "$": "\\$", "_": "\\_",
  "\\": "\\backslash ", "~": "\\sim ", "^": "\\hat{}",
};

const escapeMathText = (s: string): string => {
  let out = "";
  // Collapse runs of 2+ spaces into a visible gap; single spaces become a thin space.
  const parts = s.split(/( {2,}|\t)/);
  for (const part of parts) {
    if (/^( {2,}|\t)$/.test(part)) {
      out += "\\quad ";
      continue;
    }
    for (const ch of part) {
      if (ch === " ") out += "\\ ";
      else if (ch === "\u00a0") out += "~";
      else out += SYMBOLS[ch] ?? ch;
    }
  }
  return out;
};

const escapeTextMode = (s: string): string =>
  s.replace(/[\\{}$%#&_^~]/g, (c) => (c === "\\" ? "\\textbackslash{}" : `\\${c}`));

const DELIMS: Record<string, string> = {
  "(": "(", ")": ")", "[": "[", "]": "]", "{": "\\{", "}": "\\}",
  "|": "|", "‖": "\\|", "⟨": "\\langle", "⟩": "\\rangle", "⌊": "\\lfloor",
  "⌋": "\\rfloor", "⌈": "\\lceil", "⌉": "\\rceil", "": ".",
};
const delim = (c: string | null, fallback: string) =>
  DELIMS[c ?? fallback] ?? (c ? escapeMathText(c) : fallback);

const ACCENTS: Record<string, string> = {
  "\u0302": "\\hat", "\u0303": "\\tilde", "\u0304": "\\bar", "\u0305": "\\overline",
  "\u0307": "\\dot", "\u0308": "\\ddot", "\u20d7": "\\vec", "\u0301": "\\acute",
  "\u0300": "\\grave", "\u030c": "\\check", "\u0306": "\\breve", "\u20d6": "\\overleftarrow",
};

const NARY: Record<string, string> = {
  "∑": "\\sum", "∏": "\\prod", "∐": "\\coprod", "∫": "\\int", "∬": "\\iint",
  "∭": "\\iiint", "∮": "\\oint", "⋃": "\\bigcup", "⋂": "\\bigcap",
};

const KNOWN_FUNCS = new Set([
  "sin", "cos", "tg", "ctg", "tan", "cot", "log", "ln", "lg", "lim", "exp",
  "arcsin", "arccos", "arctg", "arcctg", "max", "min", "det",
]);

const g = (s: string) => `{${s}}`;

/** Converts the children of an OMML element (an "argument" like m:e, m:num). */
const arg = (el: El | null): string => (el ? children(el).map(node).join("") : "");

const HU_ACCENTED = "ÁÉÍÓÖŐÚÜŰáéíóöőúüű";
/** Hungarian words typed inside an equation ("és", "vagy", "ha") must not render as italic variables. */
const HU_WORD = new RegExp(
  `(?<![\\\\A-Za-z${HU_ACCENTED}])(?:[A-Za-z${HU_ACCENTED}]*[${HU_ACCENTED}][A-Za-z${HU_ACCENTED}]*|vagy|ha|ahol|illetve)(?![A-Za-z${HU_ACCENTED}])`,
  "g",
);

function run(el: El): string {
  const rPr = child(el, "m:rPr");
  const isNormalText = !!child(rPr, "m:nor");
  const scr = prop(el, "m:rPr", "m:scr");
  const text = children(el)
    .filter((c) => c.nodeName === "m:t" || c.nodeName === "w:t")
    .map((c) => c.textContent ?? "")
    .join("");
  if (!text) return "";
  if (isNormalText) return `\\text{${escapeTextMode(text)}}`;

  let latex = escapeMathText(text).replace(HU_WORD, (w) => `\\text{ ${w} }`);
  // Multi-letter function names typed as plain text, e.g. "sin" -> \sin.
  latex = latex.replace(/\b(arcsin|arccos|arctg|arcctg|sin|cos|tg|ctg|log|ln|lg|lim)\b/g, "\\$1 ");
  if (scr === "double-struck") return `\\mathbb{${latex}}`;
  if (scr === "script") return `\\mathcal{${latex}}`;
  return latex;
}

function node(el: El): string {
  switch (el.nodeName) {
    case "m:r":
      return run(el);
    case "m:sSub":
      return `${g(arg(child(el, "m:e")))}_${g(arg(child(el, "m:sub")))}`;
    case "m:sSup":
      return `${g(arg(child(el, "m:e")))}^${g(arg(child(el, "m:sup")))}`;
    case "m:sSubSup":
      return `${g(arg(child(el, "m:e")))}_${g(arg(child(el, "m:sub")))}^${g(arg(child(el, "m:sup")))}`;
    case "m:sPre":
      return `{}_${g(arg(child(el, "m:sub")))}^${g(arg(child(el, "m:sup")))}${g(arg(child(el, "m:e")))}`;
    case "m:f": {
      const type = prop(el, "m:fPr", "m:type");
      const num = arg(child(el, "m:num"));
      const den = arg(child(el, "m:den"));
      if (type === "lin") return `${g(num)}/${g(den)}`;
      if (type === "noBar") return `\\genfrac{}{}{0pt}{}${g(num)}${g(den)}`;
      return `\\frac${g(num)}${g(den)}`;
    }
    case "m:rad": {
      const hide = prop(el, "m:radPr", "m:degHide");
      const deg = arg(child(el, "m:deg"));
      const body = arg(child(el, "m:e"));
      return hide === "1" || hide === "on" || !deg ? `\\sqrt${g(body)}` : `\\sqrt[${deg}]${g(body)}`;
    }
    case "m:d": {
      const beg = prop(el, "m:dPr", "m:begChr");
      const end = prop(el, "m:dPr", "m:endChr");
      const sep = prop(el, "m:dPr", "m:sepChr") ?? "|";
      const parts = children(el).filter((c) => c.nodeName === "m:e").map(arg);
      const inner = parts.join(sep === "|" ? "\\mid " : escapeMathText(sep));
      return `\\left${delim(beg, "(")}${inner}\\right${delim(end, ")")}`;
    }
    case "m:acc": {
      const chr = prop(el, "m:accPr", "m:chr") ?? "\u0302";
      const cmd = ACCENTS[chr] ?? "\\hat";
      return `${cmd}${g(arg(child(el, "m:e")))}`;
    }
    case "m:bar": {
      const pos = prop(el, "m:barPr", "m:pos");
      const body = arg(child(el, "m:e"));
      return pos === "bot" ? `\\underline${g(body)}` : `\\overline${g(body)}`;
    }
    case "m:groupChr": {
      const pos = prop(el, "m:groupChrPr", "m:pos");
      const body = arg(child(el, "m:e"));
      return pos === "top" ? `\\overbrace${g(body)}` : `\\underbrace${g(body)}`;
    }
    case "m:nary": {
      const chr = prop(el, "m:naryPr", "m:chr") ?? "∫";
      const cmd = NARY[chr] ?? escapeMathText(chr);
      const subHide = prop(el, "m:naryPr", "m:subHide") === "1";
      const supHide = prop(el, "m:naryPr", "m:supHide") === "1";
      const sub = arg(child(el, "m:sub"));
      const sup = arg(child(el, "m:sup"));
      let out = cmd;
      if (!subHide && sub) out += `_${g(sub)}`;
      if (!supHide && sup) out += `^${g(sup)}`;
      return `${out} ${arg(child(el, "m:e"))}`;
    }
    case "m:func": {
      const name = arg(child(el, "m:fName")).trim();
      const plain = name.replace(/\\/g, "").trim();
      const fn = KNOWN_FUNCS.has(plain) ? `\\operatorname{${plain}}` : name;
      return `${fn}${g(arg(child(el, "m:e")))}`;
    }
    case "m:limLow":
      return `\\underset${g(arg(child(el, "m:lim")))}${g(arg(child(el, "m:e")))}`;
    case "m:limUpp":
      return `\\overset${g(arg(child(el, "m:lim")))}${g(arg(child(el, "m:e")))}`;
    case "m:eqArr":
      return `\\begin{aligned}${children(el)
        .filter((c) => c.nodeName === "m:e")
        .map(arg)
        .join("\\\\")}\\end{aligned}`;
    case "m:m": {
      const rows = children(el)
        .filter((c) => c.nodeName === "m:mr")
        .map((mr) =>
          children(mr)
            .filter((c) => c.nodeName === "m:e")
            .map(arg)
            .join(" & "),
        );
      return `\\begin{matrix}${rows.join("\\\\")}\\end{matrix}`;
    }
    case "m:box":
    case "m:borderBox":
    case "m:phant":
    case "m:e":
      return arg(el);
    case "m:oMath":
      return arg(el);
    // Formatting/property nodes carry no content.
    case "m:ctrlPr":
    case "w:rPr":
    case "m:rPr":
      return "";
    default:
      if (el.nodeName.endsWith("Pr")) return "";
      return arg(el);
  }
}

/** Tidy up the generated LaTeX for readability and conventional notation. */
function tidy(latex: string): string {
  return latex
    .replace(/\{\\ +/g, "{")
    .replace(/\{([A-Za-z0-9])\}(?=[_^])/g, "$1")
    // Number sets typed as plain letters: f:R→R, n∈N*  ->  ℝ, ℕ
    .replace(/(\\in\s*|\\to\s*|:\s*)([RNZ])(?![A-Za-z{])/g, "$1\\mathbb{$2}")
    .replace(/(?<![A-Za-z\\{])([RNZ])(\s*\\to)/g, "\\mathbb{$1}$2")
    .replace(/\{(\\mathbb\{[A-Z]\})\}(?=[_^])/g, "$1")
    .replace(/\\ (?=\\quad)/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([}_^)])/g, "$1")
    .trim();
}

/** Converts one `<m:oMath>` element to LaTeX (without delimiters). */
export function ommlToLatex(oMath: El): string {
  return tidy(node(oMath));
}
