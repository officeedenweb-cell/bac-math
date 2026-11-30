// Shared by client row labels and server-rendered admin pages.

/** Plain-text excerpt of RichText for a collapsed row title: "$a_{1}=\frac{2}{5}$" → "a1=2/5". */
export function plainExcerpt(text: string | null | undefined, max = 70): string {
  const plain = String(text ?? "")
    .replace(/\^\{\\circ\}/g, "°")
    .replace(/\\hat\{([A-Za-z])\}/g, "$1\u0302")
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2")
    .replace(/\\sqrt\{([^{}]*)\}/g, "√$1")
    .replace(/\\mathbb\{([A-Z])\}/g, (_m, l: string) => ({ R: "ℝ", N: "ℕ", Z: "ℤ", Q: "ℚ" })[l] ?? l)
    .replace(/\\(cdot|times)/g, "·")
    .replace(/\\to/g, "→")
    .replace(/\\circ/g, "∘")
    .replace(/\\in\b/g, "∈")
    .replace(/\\pi/g, "π")
    .replace(/\\(left|right|quad|text|hat|,|;| )/g, " ")
    .replace(/\\[a-zA-Z]+/g, "")
    .replace(/[$_{}^]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s+([,.;:])/g, "$1")
    .trim();
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
}
