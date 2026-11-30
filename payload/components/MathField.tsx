"use client";
import "katex/dist/katex.min.css";
import { TextareaInput, useField } from "@payloadcms/ui";
import type { TextareaFieldClientComponent } from "payload";
import { useRef, useState } from "react";
import { MathText } from "@/components/MathText";

/**
 * Snippets for the toolbar. "§" marks where the selection goes (or the caret,
 * if nothing is selected). Outside a formula the snippet is wrapped in $…$.
 */
const TOOLS: { label: string; title: string; snippet: string }[] = [
  { label: "Képlet $ $", title: "Képlet kezdése: a kijelölt szöveget vagy a kurzort $…$ közé teszi", snippet: "§" },
  { label: "a/b", title: "Tört – a számláló kerül a kurzorhoz, utána a nevező", snippet: "\\frac{§}{}" },
  { label: "√", title: "Négyzetgyök", snippet: "\\sqrt{§}" },
  { label: "∛", title: "Köbgyök (vagy más gyök: írd át a 3-ast)", snippet: "\\sqrt[3]{§}" },
  { label: "xⁿ", title: "Hatvány / kitevő, pl. 2^{x}", snippet: "^{§}" },
  { label: "aₙ", title: "Alsó index, pl. a_{1}", snippet: "_{§}" },
  { label: "( )", title: "Zárójel, ami a tartalomhoz igazodik (pl. tört körül)", snippet: "\\left(§\\right)" },
  { label: "·", title: "Szorzás pont", snippet: "\\cdot " },
  { label: "°", title: "Fok, pl. 60°", snippet: "^{\\circ}" },
  { label: "π", title: "Pi", snippet: "\\pi " },
  { label: "≤", title: "Kisebb vagy egyenlő", snippet: "\\le " },
  { label: "≥", title: "Nagyobb vagy egyenlő", snippet: "\\ge " },
  { label: "≠", title: "Nem egyenlő", snippet: "\\ne " },
  { label: "∈", title: "Eleme", snippet: "\\in " },
  { label: "ℝ", title: "Valós számok halmaza", snippet: "\\mathbb{R}" },
  { label: "ℕ*", title: "Pozitív természetes számok", snippet: "\\mathbb{N}^{*}" },
  { label: "∘", title: "Függvények összetétele, pl. f∘g", snippet: "\\circ " },
  { label: "→", title: "Nyíl (f: ℝ → ℝ)", snippet: "\\to " },
];

/** The short toolbar of narrow answer fields. */
const COMPACT_TOOLS = ["Képlet $ $", "a/b", "√", "xⁿ", "π"];

/** Cheat sheet: what to type → what the student sees. */
const HELP: { code: string; note: string }[] = [
  { code: "a_{1}", note: "alsó index" },
  { code: "x^{2}", note: "hatvány, kitevő" },
  { code: "2^{x+1}", note: "több karakteres kitevő: { } közé" },
  { code: "\\frac{2}{45}", note: "tört: \\frac{számláló}{nevező}" },
  { code: "-\\frac{17}{5}", note: "negatív tört" },
  { code: "3\\sqrt{3}", note: "gyök" },
  { code: "\\sqrt[3]{8}", note: "köbgyök" },
  { code: "60^{\\circ}", note: "fok" },
  { code: "4\\cdot 2^{x}", note: "szorzás pont" },
  { code: "\\pi", note: "pi" },
  { code: "x\\le 3,\\ x\\ne 0", note: "≤, ≠ (\\ge = ≥)" },
  { code: "f:\\mathbb{R}\\to \\mathbb{R}", note: "halmazok, nyíl" },
  { code: "n\\in \\mathbb{N}^{*}", note: "eleme" },
  { code: "\\left(f\\circ f\\right)\\left(-1\\right)", note: "összetétel, zárójel" },
  { code: "\\hat{A}", note: "szög jele" },
];

/** Is position `pos` inside a $…$ (or $$…$$) formula? */
function insideMath(text: string, pos: number) {
  let inside = false;
  for (let i = 0; i < pos; i++) {
    if (text[i] === "\\" && text[i + 1] === "$") {
      i++;
      continue;
    }
    if (text[i] === "$") {
      if (text[i + 1] === "$") i++;
      inside = !inside;
    }
  }
  return inside;
}

/** Admin field for RichText (`$LaTeX$`): toolbar, cheat sheet and live preview, as students will see it. */
export const MathField: TextareaFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue, showError } = useField<string>({ path });
  const text = value ?? "";
  const wrapRef = useRef<HTMLDivElement>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const compact = !!(field.admin?.custom as { compact?: boolean } | undefined)?.compact;
  const tools = compact ? TOOLS.filter((t) => COMPACT_TOOLS.includes(t.label)) : TOOLS;

  function insert(snippet: string) {
    const ta = wrapRef.current?.querySelector("textarea");
    const start = ta?.selectionStart ?? text.length;
    const end = ta?.selectionEnd ?? text.length;
    const selected = text.slice(start, end);
    const inMath = insideMath(text, start);
    // "Képlet $ $" inside a formula would just add stray $ signs.
    if (snippet === "§" && inMath) return;
    const body = snippet.replace("§", selected);
    const piece = inMath ? body : `$${body}$`;
    // Caret: at the slot ("§") if nothing was selected; with a selection, in the next
    // empty {} (e.g. the denominator of \frac{17}{}), otherwise after the inserted piece.
    const slot = snippet.indexOf("§");
    let caretInBody = slot >= 0 ? slot : body.length;
    if (selected) {
      const nextEmpty = slot >= 0 ? body.indexOf("{}", slot + selected.length) : -1;
      caretInBody = nextEmpty >= 0 ? nextEmpty + 1 : body.length;
    }
    const caret = start + (inMath ? 0 : 1) + caretInBody;
    setValue(text.slice(0, start) + piece + text.slice(end));
    requestAnimationFrame(() => {
      ta?.focus();
      ta?.setSelectionRange(caret, caret);
    });
  }

  const toolbar = readOnly ? null : (
    <div className="bm-math-tools" role="toolbar" aria-label="Képlet beszúrása">
      {tools.map((t) => (
        <button key={t.label} type="button" title={t.title} aria-label={t.title} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(t.snippet)}>
          {t.label}
        </button>
      ))}
      <span
        className="bm-math-help"
        onMouseEnter={() => setHelpOpen(true)}
        onMouseLeave={() => setHelpOpen(false)}
      >
        <button type="button" aria-expanded={helpOpen} onClick={() => setHelpOpen((o) => !o)} className="bm-math-help__btn">
          ⓘ Súgó
        </button>
        {helpOpen && (
          <div className="bm-math-help__pop" role="dialog" aria-label="Képletírás súgó">
            <p>
              <strong>Képlet = $ jelek közé írt rész.</strong> Ami $ jelek között van, abból matematikai képlet lesz; ami kívül, az
              sima szöveg. Pl. <code>Számítsd ki $a_{"{"}12{"}"}$ értékét!</code>
            </p>
            <p>A legegyszerűbb a fenti gombokkal: a jeleket és a zárójeleket a gomb beírja, te csak a számokat írod.</p>
            <table>
              <thead>
                <tr>
                  <th>Ezt írod ($ jelek közé)</th>
                  <th>Ezt látja a diák</th>
                  <th>Mire jó</th>
                </tr>
              </thead>
              <tbody>
                {HELP.map((h) => (
                  <tr key={h.code}>
                    <td>
                      <code>{h.code}</code>
                    </td>
                    <td>
                      <MathText text={`$${h.code}$`} />
                    </td>
                    <td>{h.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul>
              <li>Ha valami több karakterből áll (kitevő, index, tört része), tedd <code>{"{ }"}</code> közé: <code>2^{"{"}x+1{"}"}</code>.</li>
              <li>A számokat is érdemes $ közé tenni (<code>$-35$</code>), így a mínuszjel szép lesz.</li>
              <li>Külön sorba, középre: <code>$$…$$</code> (két $ jel).</li>
              <li>Ha piros a képlet az előnézetben, elírás van benne – leggyakrabban egy hiányzó <code>{"}"}</code>.</li>
              <li>Hosszabb anyagot kényelmesebb Wordben megírni (Alt + = az egyenletszerkesztő) és a bal menü „Feltöltés” oldalán feltölteni.</li>
            </ul>
          </div>
        )}
      </span>
    </div>
  );

  return (
    <div ref={wrapRef} className="bm-math-field">
      <TextareaInput
        path={path}
        label={field.label}
        required={field.required}
        description={field.admin?.description}
        readOnly={readOnly}
        rows={field.admin?.rows ?? 2}
        showError={showError}
        value={text}
        onChange={(e) => setValue(e.target.value)}
        BeforeInput={toolbar}
        AfterInput={
          text.trim() ? (
            <div className="bm-math-preview" aria-label="Előnézet, nem szerkeszthető">
              <div className="bm-math-preview__head">
                <span>👁 Előnézet – így látja a diák</span>
                <span className="bm-math-preview__tag">csak megjelenítés, nem szerkeszthető</span>
              </div>
              <div className="bm-math-preview__body">
                <MathText text={text} />
              </div>
            </div>
          ) : null
        }
      />
    </div>
  );
};
