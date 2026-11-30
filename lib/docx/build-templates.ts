/**
 * Builds the docx upload templates (blank + filled example for quiz, test part and
 * practice set). Used by the admin's download links – with the CURRENT topic list
 * from the database – and by `pnpm make:templates` (documents/sablon).
 * Formulas are written as real Word equations (OMML), the same structure the Word
 * equation editor produces. `pnpm verify:templates` checks the round trip.
 */
import { strToU8, zipSync } from "fflate";
import type { MockTest, PracticeSet, Quiz, RichText, Topic } from "../content/types";
import { nextTopicCode } from "../content/topic-code";
import { segments } from "./rich";
import { PELDA_KEPLET, PELDA_TESZT_II, PELDA_TESZT_III, type ExampleTestRow } from "./template-examples";
import topicsJson from "../../data/topics.json";
import testsJson from "../../data/tests.json";
import quizzesJson from "../../data/quizzes.json";
import practiceJson from "../../data/practice.json";

/** A topic as listed in the template's "Témakör-kódok" table. */
export interface TemplateTopic {
  code: string;
  title: string;
}

// The filled examples are built from the original sample content (data/*.json).
const exampleTopics = topicsJson as Topic[];
const tests = testsJson as MockTest[];
const quizzes = quizzesJson as Quiz[];
const practice = practiceJson as PracticeSet[];
const codeOf = (topicId: string) => exampleTopics.find((t) => t.id === topicId)!.code;

/* ======================= LaTeX (subset) -> OMML ======================= */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Run properties Word puts on every equation run; without them viewers render math as dots. */
const MATH_RPR = `<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/><w:lang w:val="hu-HU"/></w:rPr>`;
const mr = (s: string) => `<m:r>${MATH_RPR}<m:t xml:space="preserve">${esc(s)}</m:t></m:r>`;
/** Upright ordinary text inside an equation (\text{…}), e.g. the word "és" – kept with its spaces. */
const mrText = (s: string) => `<m:r><m:rPr><m:nor/></m:rPr>${MATH_RPR}<m:t xml:space="preserve">${esc(s)}</m:t></m:r>`;

const CMD_TEXT: Record<string, string> = {
  to: "→", in: "∈", notin: "∉", cdot: "⋅", times: "×", pm: "±", circ: "∘", le: "≤", ge: "≥", neq: "≠", pi: "π",
  infty: "∞", measuredangle: "∡", quad: "  ", ",": " ", " ": " ", "{": "{", "}": "}",
  leq: "≤", geq: "≥", ne: "≠", cup: "∪", emptyset: "∅", varnothing: "∅", int: "∫", Rightarrow: "⇒", Leftrightarrow: "⇔",
};
/** Function names, written upright in Word (ln x, sin x, lim). */
const FUNC_NAMES = new Set(["ln", "lg", "log", "sin", "cos", "tg", "ctg", "tan", "cot", "arctg", "arcsin", "arccos", "lim", "det", "max", "min"]);
const BB: Record<string, string> = { R: "ℝ", N: "ℕ", Z: "ℤ", Q: "ℚ", C: "ℂ" };

/** Minimal recursive-descent LaTeX -> OMML for the notation used in BAC Part I. */
function latexToOmml(src: string): string {
  // Normalise forms that Word stores as plain characters.
  const s = src.replace(/\^\{\\circ\}/g, "°");
  let i = 0;

  const readGroup = (): string => {
    // expects s[i] === "{"
    let depth = 0;
    const start = i + 1;
    for (; i < s.length; i++) {
      if (s[i] === "\\") { i++; continue; }
      if (s[i] === "{") depth++;
      if (s[i] === "}" && --depth === 0) break;
    }
    const inner = s.slice(start, i);
    i++; // skip }
    return inner;
  };
  const readCmd = (): string => {
    i++; // backslash
    if (!/[A-Za-z]/.test(s[i])) return s[i++];
    const start = i;
    while (i < s.length && /[A-Za-z]/.test(s[i])) i++;
    return s.slice(start, i);
  };
  const readDelim = (): string => {
    if (s[i] === "\\") {
      const c = readCmd();
      return c === "{" ? "{" : c === "}" ? "}" : c === "|" ? "‖" : "";
    }
    return s[i++] === "." ? "" : s[i - 1];
  };

  /** Parses until `stop` (a "\right" or end). Returns OMML. */
  function seq(stopAtRight = false): string {
    const atoms: string[] = [];
    let text = "";
    const flush = () => { if (text) { atoms.push(mr(text)); text = ""; } };
    const pushAtom = (xml: string) => { flush(); atoms.push(xml); };

    while (i < s.length) {
      if (stopAtRight && s.startsWith("\\right", i)) break;
      const c = s[i];
      if (c === "_" || c === "^") {
        // Script applies to the previous single character or atom.
        let base: string;
        if (text) { base = mr(text.slice(-1)); text = text.slice(0, -1); flush(); }
        else base = atoms.pop() ?? mr("");
        i++;
        const arg = () => (s[i] === "{" ? latexToOmml(readGroup()) : mr(s[i++]));
        const first = arg();
        if (c === "_" && s[i] === "^") { i++; atoms.push(`<m:sSubSup><m:e>${base}</m:e><m:sub>${first}</m:sub><m:sup>${arg()}</m:sup></m:sSubSup>`); }
        else if (c === "_") atoms.push(`<m:sSub><m:e>${base}</m:e><m:sub>${first}</m:sub></m:sSub>`);
        else atoms.push(`<m:sSup><m:e>${base}</m:e><m:sup>${first}</m:sup></m:sSup>`);
        continue;
      }
      if (c === "{") { pushAtom(latexToOmml(readGroup())); continue; }
      if (c === "\\") {
        const cmd = readCmd();
        if (cmd === "frac") {
          const num = latexToOmml(readGroup()); const den = latexToOmml(readGroup());
          pushAtom(`<m:f><m:num>${num}</m:num><m:den>${den}</m:den></m:f>`);
        } else if (cmd === "sqrt") {
          // \sqrt[3]{8}: root with a degree (cube root).
          let deg = "";
          if (s[i] === "[") {
            const end = s.indexOf("]", i);
            deg = s.slice(i + 1, end);
            i = end + 1;
          }
          pushAtom(
            deg
              ? `<m:rad><m:deg>${latexToOmml(deg)}</m:deg><m:e>${latexToOmml(readGroup())}</m:e></m:rad>`
              : `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${latexToOmml(readGroup())}</m:e></m:rad>`,
          );
        } else if (cmd === "hat") {
          pushAtom(`<m:acc><m:e>${latexToOmml(readGroup())}</m:e></m:acc>`);
        } else if (cmd === "mathbb") {
          text += BB[readGroup()] ?? "";
        } else if (cmd === "text") {
          pushAtom(mrText(readGroup()));
        } else if (cmd === "left") {
          const beg = readDelim();
          const body = seq(true);
          readCmd(); // "right"
          const end = readDelim();
          const pr = `${beg === "(" ? "" : `<m:begChr m:val="${esc(beg)}"/>`}${end === ")" ? "" : `<m:endChr m:val="${esc(end)}"/>`}`;
          pushAtom(`<m:d>${pr ? `<m:dPr>${pr}</m:dPr>` : ""}<m:e>${body}</m:e></m:d>`);
        } else if (FUNC_NAMES.has(cmd)) {
          pushAtom(mrText(cmd));
        } else if (cmd === "operatorname") {
          pushAtom(mrText(readGroup()));
        } else if (cmd === "vec" || cmd === "overrightarrow") {
          pushAtom(`<m:acc><m:accPr><m:chr m:val="⃗"/></m:accPr><m:e>${latexToOmml(readGroup())}</m:e></m:acc>`);
        } else if (cmd === "begin") {
          // \begin{pmatrix} a & b \\ c & d \end{pmatrix}: a matrix, in brackets unless plain "matrix".
          const env = readGroup();
          const endTag = `\\end{${env}}`;
          const end = s.indexOf(endTag, i);
          if (end < 0) throw new Error(`Hiányzó ${endTag} (${src})`);
          const rows = s.slice(i, end).split("\\\\").map((r) => r.split("&").map((c) => latexToOmml(c.trim())));
          i = end + endTag.length;
          const cols = Math.max(...rows.map((r) => r.length));
          const m = `<m:m><m:mPr><m:mcs><m:mc><m:mcPr><m:count m:val="${cols}"/><m:mcJc m:val="center"/></m:mcPr></m:mc></m:mcs></m:mPr>${rows
            .map((r) => `<m:mr>${r.map((c) => `<m:e>${c}</m:e>`).join("")}</m:mr>`)
            .join("")}</m:m>`;
          pushAtom(env === "pmatrix" ? `<m:d><m:e>${m}</m:e></m:d>` : m);
        } else if (cmd in CMD_TEXT) {
          text += CMD_TEXT[cmd];
        } else {
          throw new Error(`Nem támogatott LaTeX parancs a sablon generátorban: \\${cmd} (${src})`);
        }
        continue;
      }
      text += c === " " ? "" : c;
      i++;
    }
    flush();
    return atoms.join("");
  }
  return seq();
}

/* ======================= WordprocessingML ======================= */
const run = (s: string, o: { b?: boolean; i?: boolean; color?: string; size?: number } = {}) => {
  const rPr = `${o.b ? "<w:b/>" : ""}${o.i ? "<w:i/>" : ""}${o.color ? `<w:color w:val="${o.color}"/>` : ""}${o.size ? `<w:sz w:val="${o.size}"/>` : ""}`;
  return `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(s)}</w:t></w:r>`;
};

/** RichText -> one or more <w:p> (one per line), equations as OMML. */
const richParas = (rt: RichText) =>
  (rt || "")
    .split("\n")
    .map(
      (line) =>
        `<w:p>${segments(line)
          .map((seg) => (seg.math ? `<m:oMath>${latexToOmml(seg.text)}</m:oMath>` : run(seg.text.replace(/\\\$/g, "$"))))
          .join("")}</w:p>`,
    )
    .join("");

const heading = (s: string) => `<w:p><w:pPr><w:spacing w:after="120"/></w:pPr>${run(s, { b: true, size: 32, color: "1B365D" })}</w:p>`;
const note = (s: string) => `<w:p><w:pPr><w:spacing w:after="40"/></w:pPr>${run(s, { i: true, color: "595959", size: 20 })}</w:p>`;

const tc = (content: string, width: number, fill?: string) =>
  `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}</w:tcPr>${content || "<w:p/>"}</w:tc>`;

function table(headers: string[], widths: number[], rows: RichText[][]) {
  const border = (n: string) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="8EA9C1"/>`;
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(border).join("")}</w:tblBorders>` +
    `<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>` +
    `<w:tr><w:trPr><w:tblHeader/></w:trPr>${headers.map((h, i) => tc(`<w:p>${run(h, { b: true, color: "FFFFFF", size: 20 })}</w:p>`, widths[i], "1B365D")).join("")}</w:tr>` +
    rows.map((r) => `<w:tr>${r.map((c, i) => tc(richParas(c), widths[i])).join("")}</w:tr>`).join("") +
    `</w:tbl>`
  );
}

function docx(body: string, portrait = false) {
  const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const document =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="${W}" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:body>${body}` +
    (portrait
      ? `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="700" w:right="700" w:bottom="700" w:left="700" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>`
      : `<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  // A default "Normal" paragraph style is required: without it Pages ignores the
  // defaults and renders equations at ~0pt (they show up as dots).
  const styles =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="${W}">` +
    `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="hu-HU"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="40"/></w:pPr></w:pPrDefault></w:docDefaults>` +
    `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>` +
    `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>` +
    `</w:styles>`;
  const rel = (id: string, type: string, target: string) =>
    `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/${type}" Target="${target}"/>`;
  return zipSync({
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel("rId1", "officeDocument/2006/relationships/officeDocument", "word/document.xml")}</Relationships>`,
    ),
    "word/_rels/document.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel("rId1", "officeDocument/2006/relationships/styles", "styles.xml")}${rel("rId2", "officeDocument/2006/relationships/settings", "settings.xml")}</Relationships>`,
    ),
    "word/document.xml": strToU8(document),
    "word/styles.xml": strToU8(styles),
    "word/settings.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="${W}" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">` +
        `<m:mathPr><m:mathFont m:val="Cambria Math"/><m:brkBin m:val="before"/><m:brkBinSub m:val="--"/><m:smallFrac m:val="0"/><m:dispDef/><m:lMargin m:val="0"/><m:rMargin m:val="0"/><m:defJc m:val="left"/><m:wrapIndent m:val="1440"/><m:intLim m:val="subSup"/><m:naryLim m:val="undOvr"/></m:mathPr>` +
        `<w:defaultTabStop w:val="708"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`,
    ),
  });
}

/* ======================= Content ======================= */
const section = (s: string) =>
  `<w:p><w:pPr><w:spacing w:before="240" w:after="80"/></w:pPr>${run(s, { b: true, size: 26, color: "1B365D" })}</w:p>`;

const HELP_COMMON = [
  "Útmutató – ezt a szöveget a rendszer figyelmen kívül hagyja, nyugodtan bent maradhat.",
  "• Fent az ADATOK táblázat (mi ez a dokumentum), alatta a FELADATOK táblázat. A legalsó, „Témakör-kódok” táblázat csak tájékoztató, nem kell kitölteni.",
  "• Csak a sárga cellákat és a feladatok táblázatát kell kitölteni. A szürke feliratokat ne módosítsd.",
  "• Minden feladat a táblázat egy sora. Új sor: állj az utolsó cellába, és nyomd meg a Tab billentyűt.",
  "• Képleteket írhatsz úgy, ahogy eddig – sima szövegként a lenti jelekkel (pl. A∡ = 60°, 2/45), vagy a Word egyenletszerkesztőjével (Beszúrás → Egyenlet; Windowson Alt + =, Macen Control + =). Ha elakadsz, a dokumentum végén, a „Képletek beírása Wordben” rész segít.",
  "• Az üres sorokat a rendszer kihagyja. Képeket egyelőre nem tudunk importálni.",
];

const YELLOW = "FFF2B3";
const GREY = "EEF2F6";

/** The "Adatok" table: Mező | Érték (fill in) | Magyarázat. */
/** Rows: [field, value, explanation, value may contain formulas?] */
function metaTable(rows: ([string, string, string] | [string, string, string, true])[]) {
  const widths = [2200, 3600, 9000];
  const border = (n: string) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="8EA9C1"/>`;
  const head = ["Mező", "Érték – ezt töltsd ki", "Mit jelent?"];
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(border).join("")}</w:tblBorders>` +
    `<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>` +
    `<w:tr>${head.map((h, i) => tc(`<w:p>${run(h, { b: true, color: "FFFFFF", size: 20 })}</w:p>`, widths[i], "1B365D")).join("")}</w:tr>` +
    rows
      .map(
        ([k, v, why, rich]) =>
          `<w:tr>${tc(`<w:p>${run(k, { b: true })}</w:p>`, widths[0], GREY)}${tc(rich ? richParas(v) : `<w:p>${run(v, { b: true })}</w:p>`, widths[1], YELLOW)}${tc(
            why.split("\n").map((l) => `<w:p>${run(l, { size: 20, color: "404040" })}</w:p>`).join(""),
            widths[2],
          )}</w:tr>`,
      )
      .join("") +
    `</w:tbl>`
  );
}

/** Reference list of topic codes, so "1.5" is never a mystery. */
function topicCodes(list: TemplateTopic[]) {
  const widths = [1200, 9000];
  const border = (n: string) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="C9D3DE"/>`;
  return (
    section("Témakör-kódok") +
    note("A kód a témakör rövid azonosítója – nem a feladat helye a tételben. Ez a lista a sablon letöltésekor érvényes; a friss lista az admin felületen, a Témakörök menüben van.") +
    `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(border).join("")}</w:tblBorders>` +
    `<w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>` +
    `<w:tr>${["Kód", "Témakör neve"].map((h, i) => tc(`<w:p>${run(h, { b: true, size: 20 })}</w:p>`, widths[i], GREY)).join("")}</w:tr>` +
    list
      .map(
        (t) =>
          `<w:tr>${tc(`<w:p>${run(t.code, { b: true, size: 20 })}</w:p>`, widths[0])}${tc(`<w:p>${run(t.title, { size: 20 })}</w:p>`, widths[1])}</w:tr>`,
      )
      .join("") +
    `</w:tbl>`
  );
}

/* ======================= Formula cheat sheet ======================= */
/** Common symbols to copy & paste – plain text is fine for these (e.g. A∡ = 60°), no equation needed. */
const SYMBOLS_ROW = "∡   °   √   ∘   ℝ   ℕ   ℕ*   ℤ   ℚ   ∈   ∉   ≤   ≥   ≠   ≈   π   ∞   ±   ·   ×   ²   ³   →   ⇒   ⇔   ∪   ∩   ∅   Δ   α   β";

/** The symbols in a large, copyable line (Cambria Math has every glyph). */
const symbolsBlock = () =>
  note("Gyakori jelek – jelöld ki, másold ki (Ctrl + C), és illeszd be, ahová kell (Ctrl + V). Sima szövegként is jók, nem kell hozzájuk egyenlet:") +
  `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="${GREY}"/><w:spacing w:before="60" w:after="120"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/><w:sz w:val="30"/></w:rPr><w:t xml:space="preserve">${SYMBOLS_ROW}</w:t></w:r></w:p>`;

/**
 * What to type in Word's equation field (Word's own "linear" input, UnicodeMath), what
 * it becomes, and which ribbon button does the same. The result column is a real Word
 * equation. NOTE: the first column must not start with a metadata key (Típus, Cím,
 * Témakör, Képlet, Rész …) – the importer reads non-task tables as metadata.
 */
const FORMULA_TIPS: [string, string, RichText, string][] = [
  ["Tört", "2/45", "$\\frac{2}{45}$", "Szerkezetek → Tört"],
  ["Kitevő (hatvány)", "x^2   ·   2^(n+1)", "$x^{2}$   ·   $2^{n+1}$", "Szerkezetek → Index"],
  ["Alsó index", "a_1   ·   a_(n+1)", "$a_{1}$   ·   $a_{n+1}$", "Szerkezetek → Index"],
  ["Négyzetgyök", "\\sqrt(27)", "$\\sqrt{27}$", "Szerkezetek → Gyök"],
  ["Köbgyök", "\\cbrt(8)", "$\\sqrt[3]{8}$", "Szerkezetek → Gyök"],
  ["Függvények összetétele", "(f\\circ g)(x)", "$\\left(f\\circ g\\right)\\left(x\\right)$", "Szimbólumok"],
  ["Függvény jelölése", "f:\\doubleR\\rightarrow\\doubleR", "$f:\\mathbb{R}\\to \\mathbb{R}$", "Szimbólumok"],
  ["Számhalmazok", "\\doubleR  \\doubleN  \\doubleZ  \\doubleQ  \\doubleN^*", "$\\mathbb{R}$  $\\mathbb{N}$  $\\mathbb{Z}$  $\\mathbb{Q}$  $\\mathbb{N}^{*}$", "Szimbólumok"],
  ["Eleme, nem eleme", "x\\in\\doubleR   ·   x\\notin\\doubleQ", "$x\\in \\mathbb{R}$   ·   $x\\notin \\mathbb{Q}$", "Szimbólumok"],
  ["Szorzás", "3\\cdot 4   ·   3\\times 4", "$3\\cdot 4$   ·   $3\\times 4$", "Szimbólumok"],
  ["Kisebb, nagyobb, nem egyenlő", "\\le   \\ge   \\ne", "$\\le$   $\\ge$   $\\neq$", "Szimbólumok"],
  ["Pí, végtelen, plusz-mínusz", "\\pi   \\infty   \\pm", "$\\pi$   $\\infty$   $\\pm$", "Szimbólumok"],
  ["Fok és szög", "30\\degree   ·   \\measangle A", "$30^{\\circ}$   ·   $\\measuredangle A$", "Szimbólumok"],
  ["Abszolút érték", "|x-2|", "$\\left|x-2\\right|$", "Szerkezetek → Zárójel"],
  ["Logaritmus", "log_2 8", "$\\text{log}_{2}8$", "Szerkezetek → Függvény"],
  ["Szöveg a képletben", "x=1 \"és\" y=2", "$x=1\\text{ és }y=2$", "(idézőjelbe tett szöveg)"],
];

const FORMULA_NOTES = [
  "Egyszerű jelekhez (∡, °, ∘, ℝ, ≤, π, x², √27 …) NEM kell egyenlet: másold ki a jelsorból, sima szövegként is jól jelenik meg (pl. A∡ = 60°, f∘g, x ∈ ℝ).",
  "Egyenlet csak ott kell, ahol a sima szöveg nem elég: álló tört, alsó index (a₁₂, aₙ₊₁), hosszabb kitevő (2ⁿ⁺¹) vagy gyök egy kifejezés fölött (√(x+1)). Ehhez az alábbi táblázat segít.",
  "Új képlet: Beszúrás → Egyenlet (Windowson Alt + =, Macen Control + =). A szürke keretes mezőbe írj.",
  "A parancs (pl. \\sqrt, \\circ) vagy a / és ^ után nyomj SZÓKÖZT – a Word ekkor alakítja át szép képletté.",
  "Ha nem jut eszedbe a parancs: a felső Egyenlet lapon a Szerkezetek (Tört, Index, Gyök …) és a Szimbólumok gombjaival kattintva is megy.",
  "A képletből a jobbra nyíllal vagy a mellé kattintva lépsz ki. A sima szöveget (pl. „Számítsd ki”) a képleten kívül írd.",
  "Ha a LaTeX-et ismered: az Egyenlet lapon a „LaTeX” módra váltva \\frac{2}{45}, \\sqrt{27} is írható. A $…$ jeles szöveg képleten kívül NEM működik.",
  "Feltöltéskor az előnézet minden képletet megmutat – ha valami nem úgy néz ki, javítsd a Wordben, és töltsd fel újra.",
];

function formulaTable(widths = [2600, 3800, 3000, 2600]) {
  return table(
    ["Mit szeretnél?", "Írd be az egyenletmezőbe, majd szóköz", "Ez lesz belőle", "Vagy kattintással (Egyenlet lap)"],
    widths,
    FORMULA_TIPS.map(([what, type, result, button]) => [what, type, result, button]),
  );
}

/** At the end of every template. */
const formulaSection = () =>
  section("Képletek beírása Wordben") + symbolsBlock() + FORMULA_NOTES.map(note).join("") + formulaTable();

export const CHEATSHEET_NAME = "BACmath_Kepletiras_puska.docx";

/** One printable page: the cheat sheet on its own. */
export function buildCheatSheet(): Uint8Array {
  return docx(
    heading("BACmath – Képletek beírása Wordben") +
      symbolsBlock() +
      FORMULA_NOTES.map(note).join("") +
      `<w:p/>` +
      formulaTable([2500, 3400, 2700, 1900]),
    true,
  );
}

const TOPIC_WHY =
  "Melyik témakörhöz tartozik ez a dokumentum: a témakör kódja (pl. 1.5). A meglévő témakörök listája lent, a „Témakör-kódok” táblázatban.\nÚj témakörnél hagyd üresen, és írd be a nevét a következő sorba – a kódot a rendszer adja.";
/** The next free code is filled in at download time (e.g. 1.7 when 1.1–1.6 exist). */
const topicNameWhy = (list: TemplateTopic[]) =>
  `Elég a kód VAGY a név. Ha a név egy meglévő témakör neve, az anyag oda kerül.\nHa ilyen nevű témakör még nincs, feltöltéskor létrejön a következő szabad kóddal (most: ${nextTopicCode(list.map((t) => t.code))}) – az előnézet ezt előre jelzi.`;

function doc(opts: {
  title: string;
  help: string[];
  meta: Parameters<typeof metaTable>[0];
  tasksHelp: string[];
  tasks: string;
  topics: TemplateTopic[];
}) {
  return docx(
    heading(opts.title) +
      [...HELP_COMMON, ...opts.help].map(note).join("") +
      symbolsBlock() +
      section("1. Adatok – mi ez a dokumentum?") +
      metaTable(opts.meta) +
      section("2. Feladatok") +
      opts.tasksHelp.map(note).join("") +
      opts.tasks +
      topicCodes(opts.topics) +
      formulaSection(),
  );
}

const KVIZ_COLS = ["Sorszám", "Feladat", "Megjegyzés a diáknak (nem kötelező)", "Helyes válasz", "Rossz válasz 1", "Rossz válasz 2", "Rossz válasz 3", "Megoldás (nem kötelező)"];
const KVIZ_W = [800, 4000, 1800, 1600, 1600, 1600, 1600, 2000];
const TESZT_COLS = [
  "Sorszám",
  "Közös bevezető (II–III. rész, nem kötelező)",
  "Feladat",
  "Megjegyzés a diáknak (nem kötelező)",
  "Témakör",
  "Helyes válasz(ok) – soronként egy, vagy: Levezetés",
  "Megoldás (levezetésnél kötelező)",
];
const TESZT_W = [800, 2200, 3800, 1700, 1000, 2700, 2800];
const GYAK_COLS = ["Sorszám", "Feladat", "Megjegyzés a diáknak (nem kötelező)", "Válasz (nem kötelező)", "Megoldás (nem kötelező)"];
const GYAK_W = [900, 5200, 2000, 2400, 4500];
const HINT_HELP =
  "„Megjegyzés a diáknak” oszlop: ha szeretnél valamit üzenni a diáknak egy feladatnál (pl. „Figyelj az értelmezési tartományra!”), írd ide – a feladat alatt jelenik meg. Üresen is hagyhatod.";

const emptyRows = (n: number, cols: number) => Array.from({ length: n }, (_, k) => [String(k + 1), ...Array(cols - 1).fill("")]);

function kvizDoc(quiz: Quiz | null, list: TemplateTopic[]) {
  const topic = quiz ? exampleTopics.find((t) => t.id === quiz.topicId)! : null;
  return doc({
    topics: list,
    title: "BACmath – Kvíz feltöltése",
    help: [],
    meta: [
      ["Típus", "Kvíz", "Ne módosítsd. Ebből tudja a rendszer, hogy ez a dokumentum egy ellenőrző kvíz (feleletválasztós kérdések egy témakörből)."],
      ["Témakör", topic?.code ?? "", TOPIC_WHY],
      ["Témakör neve", topic?.title ?? "", topicNameWhy(list)],
      ["Cím", quiz?.title ?? "", "A kvíz neve, ezt látja a diák.\nUgyanazzal a témakörrel és címmel újra feltöltve a régi kvíz frissül; más címmel új kvízként jelenik meg a témakör oldalán."],
    ],
    tasksHelp: [
      "Tetszőleges számú kérdés lehet. Mindegyikhez 1 helyes és pontosan 3 rossz válasz kell.",
      "A helyes válasz mindig a „Helyes válasz” oszlopba kerül – a diáknak a rendszer minden indításkor összekeveri a sorrendet.",
      HINT_HELP,
    ],
    tasks: table(KVIZ_COLS, KVIZ_W, quiz
      ? quiz.questions.map((q, k) => [String(k + 1), q.prompt, q.hint ?? "", q.correct, ...q.distractors, q.solution ?? ""])
      : emptyRows(10, KVIZ_COLS.length)),
  });
}

type TestRows = { part: "I" | "II" | "III"; number: string; title: string; rows: string[][] };

/** The rows of an example: part I from the site's data, parts II–III from the examples (with a proof). */
const exampleRows = (rows: ExampleTestRow[]) =>
  rows.map((r) => [r.label, r.intro, r.prompt, r.hint, r.topic, r.answers.join("\n"), r.solution]);

function tesztDoc(t: TestRows | null, list: TemplateTopic[]) {
  return doc({
    topics: list,
    title: "BACmath – Próbatétel egy részének feltöltése",
    help: [],
    meta: [
      ["Típus", "Teszt", "Ne módosítsd. Ebből tudja a rendszer, hogy ez egy online próbatétel egy része (a diák beírja a választ)."],
      ["Teszt száma", t?.number ?? "", "Hányadik próbatétel (1, 2, 3, …). Ha még nincs ilyen számú próbatétel, létrejön.\nUgyanezzel a számmal és résszel újra feltöltve a rész tartalma frissül."],
      ["Rész", t?.part ?? "I", "Az érettségi melyik része: I, II vagy III.\nEgy fájl egy részt tölt fel – a próbatétel többi részét nem írja felül."],
      ["Cím", t?.title ?? "", "A próbatétel neve, ezt látja a diák, pl. „1. próbatétel”."],
    ],
    tasksHelp: [
      "Az I. rész 6 feladat, a II. és III. rész 2 × 3 alfeladat (1. a), 1. b), 1. c), 2. a) …). A diák a választ maga írja be, mint az igazi érettségin, az eredményt a végén látja.",
      "Sorszám: amit a diák a feladat számaként lát – az I. részben 1–6, a II–III. részben pl. „1. a)”.",
      "Közös bevezető: a II–III. részben az a), b), c) alfeladatok közös szövege (pl. „Adott az A(x) mátrix…”). Csak az a) sorába írd – a diák egyszer, az alfeladatok fölött látja. Az I. részben hagyd üresen.",
      "Helyes válasz: a végeredmény, mértékegység és szöveg nélkül. Lehet szám, megoldáshalmaz, kifejezés vagy függvény, primitív függvény + C-vel, egyenlőtlenség, intervallum, pont, vektor, egyenes egyenlete vagy mátrix (a képleteket Word-egyenletként írd be). A rendszer minden egyenértékű alakot elfogad, a feltöltéskor pedig megmutatja, minek ismerte fel a választ.",
      "Ha a helyes válasz többféleképpen is leírható, írd mindegyik alakot ugyanabba a cellába, külön sorba (Enter).",
      "Ha a feladatnak nincs végeredménye (pl. „Igazold, hogy…”, Arătați că…): a Helyes válasz cellába írd be: Levezetés. Ha van végeredménye, azt írd be – a diák is azt írja be. A diák ilyenkor leírja a levezetését, majd összeveti a te megoldásoddal, és ő jelöli be, sikerült-e – ezért a Megoldás oszlop itt kötelező. Az eredményeknél látod a levezetését, és felülbírálhatod.",
      HINT_HELP,
      "„Témakör” oszlop: melyik témakörhöz tartozik a feladat – a témakör kódja (kódlista lent). Ha a diák elhibázza, ide vezetjük: megoldóvideó, gyakorló feladatok, kvíz.",
      "A megoldóvideót az adminban csatolod a feladathoz – újrafeltöltéskor megmarad.",
    ],
    tasks: table(TESZT_COLS, TESZT_W, t ? t.rows : emptyRows(6, TESZT_COLS.length)),
  });
}

function gyakDoc(set: PracticeSet | null, list: TemplateTopic[], keplet = "") {
  const topic = set ? exampleTopics.find((t) => t.id === set.topicId)! : null;
  return doc({
    topics: list,
    title: "BACmath – Gyakorló feladatok feltöltése",
    help: [],
    meta: [
      ["Típus", "Gyakorló", "Ne módosítsd. Ebből tudja a rendszer, hogy ez gyakorló feladatsor (feladatok listája, a megoldás kattintásra nyílik)."],
      ["Témakör", topic?.code ?? "", TOPIC_WHY],
      ["Témakör neve", topic?.title ?? "", topicNameWhy(list)],
      ["Cím", set?.title ?? "", "A feladatsor neve, ezt látja a diák.\nUgyanazzal a témakörrel és címmel újra feltöltve a régi feladatsor frissül; más címmel új feladatsorként kerül a témakör oldalára (a régi mellé)."],
      [
        "Képlet (nem kötelező)",
        keplet,
        "A témakör fő képlete – a témakör oldalán, a feladatok fölött jelenik meg a „Képlet” dobozban.\nWordben egyenletként írd be (Beszúrás → Egyenlet, vagy Alt+=). Több sor is lehet, magyarázó szöveggel is (pl. „ahol n a tag sorszáma”).\nHa üresen hagyod, az adminban már beírt képlet megmarad.",
        true,
      ],
    ],
    tasksHelp: [
      "A „Válasz” és a „Megoldás” a diáknak csak kattintásra jelenik meg. Mindkettő elhagyható – ilyenkor a diák nem lát megoldás gombot.",
      HINT_HELP,
    ],
    tasks: table(GYAK_COLS, GYAK_W, set
      ? set.items.map((it, k) => [String(k + 1), it.prompt, it.hint ?? "", it.answer ?? "", it.solution ?? ""])
      : emptyRows(10, GYAK_COLS.length)),
  });
}

export const TEMPLATE_NAMES = [
  "BACmath_Kviz_sablon.docx",
  "BACmath_Kviz_pelda.docx",
  "BACmath_Teszt_sablon.docx",
  "BACmath_Teszt_pelda.docx",
  "BACmath_Teszt_pelda_II.docx",
  "BACmath_Teszt_pelda_III.docx",
  "BACmath_Gyakorlo_sablon.docx",
  "BACmath_Gyakorlo_pelda.docx",
] as const;
export type TemplateName = (typeof TEMPLATE_NAMES)[number];

export const isTemplateName = (s: string): s is TemplateName => (TEMPLATE_NAMES as readonly string[]).includes(s);

/** One template file, with `topics` in its "Témakör-kódok" table. */
export function buildTemplate(name: TemplateName, topics: TemplateTopic[]): Uint8Array {
  switch (name) {
    case "BACmath_Kviz_sablon.docx":
      return kvizDoc(null, topics);
    case "BACmath_Kviz_pelda.docx":
      return kvizDoc(quizzes.find((q) => q.id === "kviz-1-1")!, topics);
    case "BACmath_Teszt_sablon.docx":
      return tesztDoc(null, topics);
    case "BACmath_Teszt_pelda.docx": {
      const t = tests[0];
      const rows = (t.parts.find((p) => p.part === 1)?.items ?? []).map((it) => [
        it.label,
        it.intro ?? "",
        it.prompt,
        it.hint ?? "",
        codeOf(it.topicId),
        it.answers.join("\n"),
        it.solution ?? "",
      ]);
      return tesztDoc({ part: "I", number: String(t.number), title: t.title, rows }, topics);
    }
    case "BACmath_Teszt_pelda_II.docx":
      return tesztDoc({ part: "II", number: "1", title: "1. próbatétel", rows: exampleRows(PELDA_TESZT_II) }, topics);
    case "BACmath_Teszt_pelda_III.docx":
      return tesztDoc({ part: "III", number: "1", title: "1. próbatétel", rows: exampleRows(PELDA_TESZT_III) }, topics);
    case "BACmath_Gyakorlo_sablon.docx":
      return gyakDoc(null, topics);
    case "BACmath_Gyakorlo_pelda.docx":
      return gyakDoc(practice.find((p) => p.id === "gyakorlo-1-5")!, topics, PELDA_KEPLET);
  }
}
