/**
 * Reads a .docx into a flat list of blocks (paragraphs and tables) whose text
 * is RichText: plain text with Word equations converted to `$LaTeX$`.
 *
 * Works in Node and in the browser (fflate + xmldom, no native deps), so the
 * same code can power a CLI script, a browser preview, and the Payload importer.
 */
import { unzipSync, strFromU8 } from "fflate";
import { DOMParser } from "@xmldom/xmldom";
import { ommlToLatex } from "./omml";
import type { RichText } from "../content/types";

export interface ParagraphBlock {
  type: "p";
  text: RichText;
  /** Word list (auto-numbered) paragraph. */
  list: boolean;
  /** Paragraph contains an image/drawing that the importer cannot carry over yet. */
  hasImage: boolean;
}

export interface TableBlock {
  type: "table";
  /** rows -> cells -> cell text (cell paragraphs joined with "\n"). */
  rows: RichText[][];
  /** rows -> cells -> background colour ("E2EFDA") or null; some teachers mark the right answer by colour. */
  fills?: (string | null)[][];
}

export type Block = ParagraphBlock | TableBlock;

/** Placed in table cell text where Word had an image, so validators can flag it. */
export const IMAGE_MARKER = "[[KÉP]]";

type El = Element;

const children = (el: El): El[] => {
  const out: El[] = [];
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === 1) out.push(n as El);
  }
  return out;
};

interface InlineState {
  out: string;
  hasImage: boolean;
  /** The last thing appended was an equation (to insert a space before following text). */
  afterMath: boolean;
}

const WORDISH = /[\p{L}\p{N}]/u;

const SKIP = new Set(["w:pPr", "w:rPr", "w:del", "w:delText", "w:instrText", "w:proofErr", "w:bookmarkStart", "w:bookmarkEnd"]);

function inline(el: El, st: InlineState) {
  for (const c of children(el)) {
    const name = c.nodeName;
    if (SKIP.has(name)) continue;
    switch (name) {
      case "w:t": {
        const t = (c.textContent ?? "").replace(/\$/g, "\\$");
        if (st.afterMath && WORDISH.test(t.charAt(0))) st.out += " ";
        st.out += t;
        if (t) st.afterMath = false;
        break;
      }
      case "w:tab":
        st.out += " ";
        break;
      case "w:br":
      case "w:cr":
        st.out += "\n";
        break;
      case "w:sym":
        st.out += String.fromCharCode(parseInt(c.getAttribute("w:char") ?? "20", 16) & 0xff);
        break;
      case "m:oMath": {
        const latex = ommlToLatex(c);
        if (!latex) break;
        if (WORDISH.test(st.out.slice(-1))) st.out += " ";
        st.out += `$${latex}$`;
        st.afterMath = true;
        break;
      }
      case "m:oMathPara": {
        const maths = children(c).filter((m) => m.nodeName === "m:oMath").map(ommlToLatex);
        if (maths.length) st.out += `$$${maths.join("\\\\")}$$`;
        break;
      }
      case "w:drawing":
      case "w:pict":
      case "w:object":
        st.hasImage = true;
        break;
      default:
        inline(c, st);
    }
  }
}

/** Merge adjacent inline math like `$a$$b$` produced by split equations. */
const mergeMath = (s: string) => s.replace(/(?<!\$)\$(?!\$)([^$]*?)\$\$(?!\$)([^$]*?)\$(?!\$)/g, (_m, a, b) => `$${a}${b}$`);

function paragraph(p: El): ParagraphBlock {
  const st: InlineState = { out: "", hasImage: false, afterMath: false };
  inline(p, st);
  const pPr = children(p).find((c) => c.nodeName === "w:pPr");
  const list = !!pPr && children(pPr).some((c) => c.nodeName === "w:numPr");
  return { type: "p", text: mergeMath(st.out).replace(/[  ]+$/g, ""), list, hasImage: st.hasImage };
}

/** The cell's own shading (w:tcPr/w:shd/@w:fill), if any. */
function cellFill(tc: El): string | null {
  const pr = children(tc).find((c) => c.nodeName === "w:tcPr");
  const shd = pr && children(pr).find((c) => c.nodeName === "w:shd");
  const fill = shd?.getAttribute("w:fill");
  return fill && fill !== "auto" ? fill.toUpperCase() : null;
}

function table(tbl: El): TableBlock {
  const rows: RichText[][] = [];
  const fills: (string | null)[][] = [];
  for (const tr of children(tbl).filter((c) => c.nodeName === "w:tr")) {
    const row: RichText[] = [];
    const rowFills: (string | null)[] = [];
    for (const tc of children(tr).filter((c) => c.nodeName === "w:tc" || c.nodeName === "w:sdt")) {
      rowFills.push(cellFill(tc));
      const paras = collectParagraphs(tc).map((p) => {
        const para = paragraph(p);
        return (para.text.trim() + (para.hasImage ? ` ${IMAGE_MARKER}` : "")).trim();
      });
      // Equations alone in a cell come out as display math; in a cell they belong inline.
      row.push(paras.filter(Boolean).join("\n").replace(/\$\$([^$]*)\$\$/g, (_m, x) => `$${x}$`));
    }
    rows.push(row);
    fills.push(rowFills);
  }
  return { type: "table", rows, fills };
}

function collectParagraphs(el: El): El[] {
  const out: El[] = [];
  for (const c of children(el)) {
    if (c.nodeName === "w:p") out.push(c);
    else if (c.nodeName !== "w:tbl") out.push(...collectParagraphs(c));
  }
  return out;
}

function body(el: El, out: Block[]) {
  for (const c of children(el)) {
    if (c.nodeName === "w:p") out.push(paragraph(c));
    else if (c.nodeName === "w:tbl") out.push(table(c));
    else if (c.nodeName === "w:sdt" || c.nodeName === "w:sdtContent") body(c, out);
  }
}

export function readDocx(bytes: Uint8Array): Block[] {
  const files = unzipSync(bytes, { filter: (f) => f.name === "word/document.xml" });
  const xml = files["word/document.xml"];
  if (!xml) throw new Error("Nem érvényes .docx fájl (hiányzik a word/document.xml).");
  const doc = new DOMParser().parseFromString(strFromU8(xml), "text/xml");
  const bodyEl = doc.getElementsByTagName("w:body")[0] as unknown as El | undefined;
  if (!bodyEl) throw new Error("Üres dokumentum.");
  const out: Block[] = [];
  body(bodyEl, out);
  return out;
}
