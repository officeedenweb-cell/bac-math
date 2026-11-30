"use client";
import katex from "katex";
import { typedToLatex } from "@/lib/answers/preview";

/** What the student types → how we understand it. Rendered with the same preview as the answer field. */
const EXAMPLES: { what: string; typed: string; note?: string }[] = [
  { what: "Egész szám, negatív szám", typed: "-35" },
  { what: "Tizedes tört", typed: "0,5", note: "vesszővel vagy ponttal is jó: 0.5" },
  { what: "Tört", typed: "2/45", note: "perjellel: számláló / nevező" },
  { what: "Összetett tört", typed: "(1+√5)/2", note: "a több tagú számlálót / nevezőt tedd zárójelbe" },
  { what: "Négyzetgyök", typed: "3√3", note: "a √ gombbal, vagy így: 3*sqrt(3)" },
  { what: "Gyök alatt több tag", typed: "√(2+7)" },
  { what: "Hatvány", typed: "2^(x+1)", note: "kitevőben több tag: zárójelbe" },
  { what: "Pi, logaritmus", typed: "π/2 + ln 3" },
  { what: "Több megoldás", typed: "{-3; 2}", note: "kapcsos zárójelben vagy csak pontosvesszővel: -3; 2 – a sorrend mindegy" },
  { what: "Nincs megoldás", typed: "∅", note: "vagy írd be: nincs megoldás" },
  { what: "Kifejezés, függvény", typed: "f'(x) = (x+2)e^x/(x+1)^2", note: "az „f'(x) =” elhagyható" },
  { what: "Primitív függvény", typed: "x^2/e + C" },
  { what: "Egyenes egyenlete", typed: "y = 2x + 1", note: "bármilyen alakban jó, pl. 2x - y + 1 = 0" },
  { what: "Egyenlőtlenség", typed: "e^x ≥ x + 1", note: "a ≥ gombbal, vagy így: >=" },
  { what: "Intervallum", typed: "(-∞, 7/2]", note: "több intervallum: (-∞, -1) ∪ (2, ∞)" },
  { what: "Határérték végtelen", typed: "+∞" },
  { what: "Pont, rendszer megoldása", typed: "A(2, 3)", note: "rendszernél: (x, y, z) = (1, 2, 3)" },
  { what: "Vektor", typed: "2i - 3j" },
  { what: "Polinom", typed: "X^2 - 2X + 4" },
  { what: "Igazolás (egyenlőség)", typed: "AB = BC = 10" },
];

const tex = (s: string) => katex.renderToString(`\\displaystyle ${typedToLatex(s)}`, { throwOnError: false, strict: "ignore" });

export function AnswerGuide({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "text-sm" : ""}>
      <ul className="space-y-1.5 text-sm text-ink">
        <li>
          <strong className="text-navy-800">Csak az eredményt írd be</strong>, mértékegység nélkül (nem „15 cm²”, hanem{" "}
          <code className="rounded bg-navy-50 px-1">15</code>).
        </li>
        <li>
          <strong className="text-navy-800">Nem kell $ jel és LaTeX</strong> – írd úgy, ahogy a billentyűzeten, vagy
          használd a mező alatti gombokat (√, a/b, xⁿ, π…).
        </li>
        <li>
          A mező alatt az <strong className="text-navy-800">„Így értjük”</strong> sor mutatja, hogyan olvassuk a
          válaszodat – ha nem azt látod, amit gondoltál, tegyél zárójelet.
        </li>
        <li>Az egyenértékű alakok mind jók: 3√3 = √27, 0,5 = 1/2, 4x + 3 = 3 + 4x.</li>
        <li>Mátrixot a megjelenő rácsba írsz, elemenként.</li>
      </ul>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs tracking-wide text-muted uppercase">
              <th className="py-2 pr-3 font-semibold">Mit írnál?</th>
              <th className="py-2 pr-3 font-semibold">Ezt gépeld be</th>
              <th className="py-2 font-semibold">Így értjük</th>
            </tr>
          </thead>
          <tbody>
            {EXAMPLES.map((e) => (
              <tr key={e.typed} className="border-b border-line/60 align-top last:border-0">
                <td className="py-2 pr-3 text-ink">
                  {e.what}
                  {e.note && !compact && <span className="block text-xs text-muted">{e.note}</span>}
                </td>
                <td className="py-2 pr-3">
                  <code className="rounded bg-navy-50 px-1.5 py-0.5 font-mono text-navy-800">{e.typed}</code>
                </td>
                <td className="py-2 text-base" dangerouslySetInnerHTML={{ __html: tex(e.typed) }} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        Ha ismered a LaTeX-et, az is működik (pl. <code>\frac{"{2}{45}"}</code> vagy <code>$\sqrt{"{2}"}$</code>), de nem kötelező.
      </p>
    </div>
  );
}
