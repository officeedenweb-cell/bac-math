/**
 * Parser + validator for the BACmath docx upload template.
 *
 * Template layout (see documents/sablon/):
 *   Típus: Kvíz | Teszt | Gyakorló
 *   Témakör: 1.1            (Kvíz, Gyakorló – the code of an existing topic, or…)
 *   Témakör neve: …         (…its name; an unknown name creates a topic with the next code)
 *   Teszt száma: 1          (Teszt)
 *   Cím: ...
 *   + one table; columns are matched by header name, so order does not matter:
 *     Kvíz:     Sorszám | Feladat | (Megjegyzés a diáknak) | Helyes válasz | Rossz válasz 1-3 | Megoldás
 *     Teszt:    Sorszám | (Közös bevezető) | Feladat | (Megjegyzés a diáknak) | Témakör |
 *               Helyes válasz(ok) – one accepted form per line, or "Levezetés" for a proof |
 *               Rossz válasz 1-3 (filled in: multiple choice) | Megoldás
 *     Gyakorló: Sorszám | Feladat | (Megjegyzés a diáknak) | Válasz | Megoldás
 *
 * Everything else in the document (instructions, notes) is ignored.
 * The importer always shows a preview with issues before anything is saved.
 */
import { IMAGE_MARKER, type Block } from "./read-docx";
import { answerKey, normalizeAnswer } from "./rich";
import { isProofMarker, parseAnswer } from "../answers/check";
import type { ExamPart, MCQuestion, PracticeItem, RichText, TestItem } from "../content/types";
import { isTopicCode, nextTopicCode, normalizeTopicCode, TOPIC_CODE_HINT, topicNameKey } from "../content/topic-code";

export type TemplateKind = "kviz" | "teszt" | "gyakorlo";

export interface ImportIssue {
  level: "error" | "warning";
  /** 1-based data row number in the table, if the issue belongs to a row. */
  row?: number;
  message: string;
}

/** Test item as read from the template; `topicCode` is resolved to a topic id on save. */
export interface ParsedTestItem extends Omit<TestItem, "topicId" | "videoUrl" | "id" | "number"> {
  topicCode: string;
}

interface Base {
  title: string;
  issues: ImportIssue[];
}
/** A topic the upload will create (its name was not found; `code` is the next free one). */
export interface NewTopic {
  code: string;
  title: string;
}
export type ImportResult =
  | (Base & { kind: "kviz"; topicCode: string; newTopic?: NewTopic; questions: MCQuestion[] })
  | (Base & { kind: "teszt"; testNumber: number; part: ExamPart; items: ParsedTestItem[] })
  | (Base & { kind: "gyakorlo"; topicCode: string; newTopic?: NewTopic; intro?: string; items: PracticeItem[] })
  | (Base & { kind: null });


const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9#]/g, "");

type Col = "num" | "intro" | "prompt" | "hint" | "correct" | "wrong" | "answer" | "solution" | "topic";

function columnOf(header: string): Col | null {
  const h = fold(header);
  if (h === "#" || h.startsWith("sorszam") || h === "nr") return "num";
  if (h.startsWith("helyes") || h === "jovalasz") return "correct";
  if (h.startsWith("rossz") || h.startsWith("helytelen")) return "wrong";
  if (h.startsWith("megoldas") || h.startsWith("levezetes")) return "solution";
  if (h.startsWith("temakor")) return "topic";
  if (h.startsWith("kozos") || h.startsWith("bevezeto")) return "intro";
  if (h.startsWith("megjegyzes") || h.startsWith("utmutatas")) return "hint";
  if (h.startsWith("valasz") || h.startsWith("eredmeny")) return "answer";
  if (h.startsWith("feladat") || h.startsWith("kerdes")) return "prompt";
  return null;
}

function kindOf(v: string): TemplateKind | null {
  const f = fold(v);
  if (f.startsWith("kviz")) return "kviz";
  if (f.startsWith("teszt") || f.startsWith("probatetel")) return "teszt";
  if (f.startsWith("gyakorlo")) return "gyakorlo";
  return null;
}

export interface ParseOptions {
  /** Topics that exist in the CMS. Unknown codes become errors; unknown names become new topics. */
  knownTopics?: { code: string; title: string }[];
}

export function parseTemplate(blocks: Block[], opts: ParseOptions = {}): ImportResult {
  const issues: ImportIssue[] = [];
  const err = (message: string, row?: number) => issues.push({ level: "error", row, message });
  const warn = (message: string, row?: number) => issues.push({ level: "warning", row, message });

  // ---- Metadata: "Adatok" table (Mező | Érték | Magyarázat) or "Kulcs: érték" lines ----
  const meta: Record<string, string> = {};
  const setMeta = (rawKey: string, value: string) => {
    const k = fold(rawKey.replace(/\(.*?\)/g, ""));
    const key = k.includes("tipus")
      ? "tipus"
      : k.includes("tesztszama") || k.includes("hanyadik")
        ? "tesztszama"
        : k === "resz" || k.startsWith("reszt") || k === "erettsegiresz"
          ? "resz"
        : k.startsWith("temakornev")
          ? "temakornev"
        : k.startsWith("temakor")
          ? "temakor"
          : k.startsWith("cim")
            ? "cim"
            : k.startsWith("keplet") || k.startsWith("bevezet")
              ? "keplet"
              : null;
    if (key && !(key in meta) && value.trim()) meta[key] = value.trim();
  };
  for (const b of blocks) {
    if (b.type === "p") {
      const m = b.text.match(/^\s*([^:$]{2,30}?)\s*:\s*(.+?)\s*$/);
      if (m) setMeta(m[1], m[2]);
    } else if (!b.rows[0]?.some((h) => columnOf(h) === "prompt")) {
      for (const r of b.rows) if (r.length >= 2) setMeta(r[0], r[1]);
    }
  }
  const kind = meta.tipus ? kindOf(meta.tipus) : null;
  const title = meta.cim?.trim() ?? "";
  if (!kind) {
    err("Hiányzik vagy ismeretlen a „Típus” mező (Kvíz, Teszt vagy Gyakorló).");
    return { kind: null, title, issues };
  }
  if (!title) warn("Hiányzik a „Cím” mező.");

  const known = opts.knownTopics;
  const byCode = (c: string) => known?.find((t) => t.code === c);
  const byName = (n: string) => known?.find((t) => topicNameKey(t.title) === topicNameKey(n));

  /** A test row's topic: the code of an existing topic. */
  const checkTopic = (code: string | undefined, row?: number): string => {
    const c = normalizeTopicCode(code ?? "");
    if (!c) err("Hiányzik a témakör kódja (pl. 1.1).", row);
    else if (!isTopicCode(c)) err(`Érvénytelen témakör kód: „${code}”. ${TOPIC_CODE_HINT}.`, row);
    else if (known && !byCode(c))
      err(`Ismeretlen témakör: ${c}. Előbb hozd létre – az adminban, vagy egy kvíz / gyakorló sablonnal a nevével.`, row);
    return c;
  };

  /**
   * The document's topic (Kvíz, Gyakorló): its code and/or its name.
   *   code only → that topic; name only → the topic with that name, or a NEW topic
   *   with the next free code; both → the code wins (warning if the name differs).
   */
  const docTopic = (): { topicCode: string; newTopic?: NewTopic } => {
    const code = normalizeTopicCode(meta.temakor ?? "");
    const name = (meta.temakornev ?? "").replace(/\s+/g, " ").trim();
    if (code) {
      if (!isTopicCode(code)) {
        err(`Érvénytelen témakör kód: „${meta.temakor}”. ${TOPIC_CODE_HINT}.`);
        return { topicCode: code };
      }
      if (!known) return { topicCode: code };
      const existing = byCode(code);
      if (existing) {
        if (name && topicNameKey(name) !== topicNameKey(existing.title))
          warn(`A ${code} kódú témakör neve „${existing.title}”, a dokumentumban „${name}” áll. Az anyag a ${code} – ${existing.title} témakörhöz kerül.`);
        return { topicCode: code };
      }
      if (name) {
        const named = byName(name);
        if (named) {
          warn(`A „${named.title}” témakör kódja ${named.code}, nem ${code} – az anyag oda kerül.`);
          return { topicCode: named.code };
        }
        return { topicCode: code, newTopic: { code, title: name } };
      }
      err(`A ${code} kódú témakör még nem létezik. Írd be a nevét a „Témakör neve” sorba (a kód maradhat üresen), vagy hozd létre az adminban.`);
      return { topicCode: code };
    }
    if (name) {
      const named = byName(name);
      if (named) return { topicCode: named.code };
      const next = nextTopicCode((known ?? []).map((t) => t.code));
      return { topicCode: next, newTopic: { code: next, title: name } };
    }
    err("Hiányzik a témakör: írd be a kódját (pl. 1.5), vagy új témakörnél a nevét a „Témakör neve” sorba.");
    return { topicCode: "" };
  };

  // ---- Table ----
  const table = blocks.find(
    (b): b is Extract<Block, { type: "table" }> => b.type === "table" && b.rows[0]?.some((h) => columnOf(h) === "prompt"),
  );
  if (!table) {
    err("Nem található a feladatokat tartalmazó táblázat (a fejlécben kell egy „Feladat” oszlop).");
    return { kind: null, title, issues };
  }
  const cols = table.rows[0].map(columnOf);
  const idx = (c: Col) => cols.indexOf(c);
  const wrongIdx = cols.flatMap((c, i) => (c === "wrong" ? [i] : []));

  const rows = table.rows
    .slice(1)
    .map((cells, i) => ({ cells: cells.map((c) => c.trim()), n: i + 1 }))
    .filter(({ cells }) => cells.some((c, i) => c && cols[i] !== "num"));
  if (rows.length === 0) err("A táblázatban nincs kitöltött feladat.");

  const cell = (cells: string[], c: Col): RichText => (idx(c) >= 0 ? cells[idx(c)] ?? "" : "");
  const imageCheck = (cells: string[], n: number) => {
    if (cells.some((c) => c.includes(IMAGE_MARKER))) err("Képet tartalmaz – a képek importálása még nem támogatott.", n);
  };

  const mcq = (cells: string[], n: number, id: string): MCQuestion => {
    const prompt = cell(cells, "prompt");
    const correctCell = cell(cells, "correct");
    if (correctCell.includes("\n")) err("Kvíznél csak egy helyes válasz lehet (a cellában több sor van).", n);
    const correct = normalizeAnswer(correctCell);
    const distractors = wrongIdx.map((i) => normalizeAnswer(cells[i] ?? "")).filter(Boolean);
    const solution = cell(cells, "solution");
    const hint = cell(cells, "hint");
    if (!prompt) err("Üres a feladat szövege.", n);
    if (!correct) err("Hiányzik a helyes válasz.", n);
    if (distractors.length !== 3) err(`${distractors.length} rossz válasz van megadva, 3 kell.`, n);
    const keys = [correct, ...distractors].filter(Boolean).map(answerKey);
    if (new Set(keys).size !== keys.length) err("Két válaszlehetőség megegyezik.", n);
    imageCheck(cells, n);
    return { id, prompt, correct, distractors, ...(solution ? { solution } : {}), ...(hint ? { hint } : {}) };
  };

  if (kind === "kviz") {
    if (idx("correct") < 0) err("Hiányzik a „Helyes válasz” oszlop.");
    const { topicCode, newTopic } = docTopic();
    const questions = rows.map(({ cells, n }) => mcq(cells, n, `${topicCode}-${n}`));
    return { kind, title, topicCode, ...(newTopic ? { newTopic } : {}), questions, issues };
  }

  if (kind === "teszt") {
    if (idx("correct") < 0) err("Hiányzik a „Helyes válasz” oszlop.");
    // Which part of the exam this file fills in (I, II, III); missing = I (older templates).
    const partRaw = fold(meta.resz ?? "i").replace(/resz/g, "");
    const part = ({ i: 1, "1": 1, ii: 2, "2": 2, iii: 3, "3": 3 } as Record<string, ExamPart>)[partRaw];
    if (!part) err(`Ismeretlen rész: „${meta.resz}”. I, II vagy III lehet.`);
    if (idx("topic") < 0) err("Hiányzik a „Témakör” oszlop (melyik témakörhöz vezessen a hibás válasz).");
    const testNumber = Number((meta.tesztszama ?? "").replace(/\D/g, ""));
    if (!testNumber) err("Hiányzik a „Teszt száma” mező.");
    const items = rows.map(({ cells, n }): ParsedTestItem => {
      // "Sorszám" is free text: "3" in part I, "2. a)" in parts II–III. Empty = position.
      const label = cell(cells, "num").replace(/\.$/, "").trim() || String(n);
      const prompt = cell(cells, "prompt");
      // "Levezetés" in the answer cell: a proof ("Igazold, hogy…") – the student writes it out and compares it with the solution.
      const proof = isProofMarker(cell(cells, "correct"));
      // Wrong answers filled in: a multiple-choice item (the student picks from the four).
      const wrongs = wrongIdx.map((i) => normalizeAnswer(cells[i] ?? "")).filter(Boolean);
      const choice = !proof && wrongs.length > 0;
      // One accepted answer per line inside the cell (the teacher presses Enter between forms).
      const answers = proof ? [] : cell(cells, "correct").split("\n").map(normalizeAnswer).filter(Boolean);
      if (choice) {
        if (answers.length > 1) err("Feleletválasztós feladatnál csak egy helyes válasz lehet (a cellában több sor van).", n);
        if (wrongs.length !== 3) err(`${wrongs.length} rossz válasz van megadva – feleletválasztósnál 3 kell (vagy egy se, ha a diák írja be a választ).`, n);
        const keys = [answers[0] ?? "", ...wrongs].map(answerKey);
        if (new Set(keys).size !== keys.length) err("Két válaszlehetőség megegyezik.", n);
      }
      const solution = cell(cells, "solution");
      const hint = cell(cells, "hint");
      if (!prompt) err("Üres a feladat szövege.", n);
      if (!proof && !answers.length) err("Hiányzik a helyes válasz (bizonyításnál írd be: Levezetés).", n);
      if (proof && !solution) err("Levezetésnél add meg a megoldást – a diák ezzel veti össze a sajátját.", n);
      const keys = answers.map(answerKey);
      if (new Set(keys).size !== keys.length) err("Ugyanaz a helyes válasz kétszer szerepel.", n);
      // A typed answer must be machine-checkable (same parser as the checker); options need not be.
      for (const a of choice ? [] : answers) {
        if (!parseAnswer(a))
          err(
            `A helyes válasz („${a}”) nem ellenőrizhető. Mértékegység és szöveg nélkül írd be (pl. „15 cm²” helyett „15”). ` +
              `Használható: szám, megoldáshalmaz ({-3, 2}), kifejezés (4x + 3), primitív + C, egyenlőtlenség, intervallum ((-∞, 3]), ` +
              `pont (A(2, 3)), vektor (2i + 3j), egyenes (y = 2x + 1), mátrix. Ha a feladat bizonyítás, írd be: Levezetés.`,
            n,
          );
      }
      if (proof && wrongs.length) warn("Levezetésnél nincsenek rossz válaszok – a „Rossz válasz” oszlopokat figyelmen kívül hagyjuk.", n);
      imageCheck(cells, n);
      const intro = cell(cells, "intro");
      return {
        label,
        ...(intro ? { intro } : {}),
        prompt,
        ...(hint ? { hint } : {}),
        ...(proof ? { kind: "proof" as const } : choice ? { kind: "choice" as const, distractors: wrongs } : {}),
        answers: choice ? answers.slice(0, 1) : answers,
        topicCode: checkTopic(cell(cells, "topic"), n),
        ...(solution ? { solution } : {}),
      };
    });
    const labels = items.map((i) => i.label);
    if (new Set(labels).size !== labels.length) err("Ismétlődő sorszám a táblázatban.");
    if (part === 1 && items.length !== 6) warn(`${items.length} feladat van; az I. rész 6 feladatból áll.`);
    return { kind, title, testNumber, part: part ?? 1, items, issues };
  }

  // gyakorlo
  const { topicCode, newTopic } = docTopic();
  const items: PracticeItem[] = rows.map(({ cells, n }) => {
    const prompt = cell(cells, "prompt");
    const answer = normalizeAnswer(cell(cells, "answer") || cell(cells, "correct"));
    const solution = cell(cells, "solution");
    const hint = cell(cells, "hint");
    if (!prompt) err("Üres a feladat szövege.", n);
    imageCheck(cells, n);
    return { id: `${topicCode}-${n}`, prompt, ...(hint ? { hint } : {}), ...(answer ? { answer } : {}), ...(solution ? { solution } : {}) };
  });
  // "Képlet" row: a line that is only an equation is shown as a centred, large formula.
  const intro = (meta.keplet ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (/^\$[^$]+\$$/.test(l) ? `$${l}$` : l))
    .join("\n");
  return { kind, title, topicCode, ...(newTopic ? { newTopic } : {}), ...(intro ? { intro } : {}), items, issues };
}
