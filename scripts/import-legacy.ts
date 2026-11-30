/**
 * One-off conversion of the teacher's existing documents (documents/) into the
 * seed JSON used by the frontend (data/). The old files use three different
 * layouts, so this script has a parser per layout. New content should use the
 * docx template instead (lib/docx/template.ts).
 *
 * Usage: pnpm import:legacy
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { readDocx, type Block, type ParagraphBlock } from "../lib/docx/read-docx";
import { normalizeAnswer, stripNumbering, answerKey } from "../lib/docx/rich";
import type { MockTest, PracticeItem, PracticeSet, Quiz, Topic, MCQuestion, TestItem } from "../lib/content/types";

const DOCS = join(process.cwd(), "documents");
const OUT = join(process.cwd(), "data");
const warnings: string[] = [];
const warn = (file: string, msg: string) => warnings.push(`${file}: ${msg}`);

const TOPICS: Topic[] = [
  { id: "szamtani-haladvany", code: "1.1", part: 1, position: 1, title: "Számtani haladvány", access: "free" },
  { id: "fuggvenyek-osszetetele", code: "1.2", part: 1, position: 2, title: "Függvények összetétele", access: "free" },
  { id: "exponencialis-egyenletek", code: "1.3", part: 1, position: 3, title: "Exponenciális egyenletek", access: "free" },
  { id: "valoszinuseg", code: "1.4", part: 1, position: 4, title: "Valószínűségszámítás", access: "free" },
  { id: "szakasz-hossza", code: "1.5", part: 1, position: 5, title: "Szakasz hossza és háromszög kerülete", access: "free" },
  { id: "haromszog-terulete", code: "1.6", part: 1, position: 6, title: "A háromszög területe", access: "free" },
];
const topicByCode = (code: string) => TOPICS.find((t) => t.code === code)!;

const FILES = {
  test1: "1. Teszt/1. teszt I. rész.docx",
  quizzes: {
    "1.1": "Kvízek az 1. teszthez/1.1.-2.1  Kvíz Számtani haladvány tagja.docx",
    "1.2": "Kvízek az 1. teszthez/1.2. -2.2 Kvíz Függvények összetétele.docx",
    "1.3": "Kvízek az 1. teszthez/1.3. Kvíz Exponenciális egyenletek-másodfokú egyenletre visszavezethető.docx",
    "1.4": "Kvízek az 1. teszthez/1.4. -2.4. Kvíz Valoszinusegszamitas.docx",
    "1.5": "Kvízek az 1. teszthez/1.5. Kvíz Szakasz hossza.docx",
    "1.6": "Kvízek az 1. teszthez/1.6. kvíz A háromszög területe.docx",
  },
  practice: {
    "1.1": "Gyakorló feladatok az 1. teszthez/1.1. Általános tag képlete.docx",
    "1.2": "Gyakorló feladatok az 1. teszthez/1.2. Elsőfokú függvények összetétele.docx",
    "1.3": "Gyakorló feladatok az 1. teszthez/1. 3. Exponenciális egyenletek-másodfokú egyenletre visszavezethető.docx",
    "1.4": "Gyakorló feladatok az 1. teszthez/1. 4. Valószínűség.docx",
    "1.5": "Gyakorló feladatok az 1. teszthez/1.5. Szakasz_hossza_es_Haromszog_kerulete.docx",
    "1.6": "Gyakorló feladatok az 1. teszthez/1.6.  A haromszog_terulete.docx",
  },
} as const;

const load = (rel: string) => readDocx(readFileSync(join(DOCS, rel)));
const paras = (blocks: Block[]) =>
  blocks.filter((b): b is ParagraphBlock => b.type === "p" && b.text.trim() !== "");

function checkQuestion(file: string, label: string, q: MCQuestion) {
  if (!q.prompt) warn(file, `${label}: üres feladatszöveg`);
  if (!q.correct) warn(file, `${label}: hiányzik a helyes válasz`);
  if (q.distractors.length !== 3) warn(file, `${label}: ${q.distractors.length} rossz válasz (3 kell)`);
  const keys = [q.correct, ...q.distractors].map(answerKey);
  if (new Set(keys).size !== keys.length) warn(file, `${label}: ismétlődő válaszlehetőség`);
}

/**
 * Equivalent forms of the correct answer that are also accepted (not in the
 * teacher's document; added so the example template shows the multi-answer cell).
 * Each one was checked by hand:
 *   1. a₁₂ = a₁ + 11r = -2 + 11·(-3) = -35
 *   4. 4 primes (11, 13, 17, 19) out of 90 two-digit numbers: 4/90 = 2/45
 *   5. AB = √((-2+1)² + (0+1)²) = √2
 *   6. T = ½·3·4·sin 60° = 3√3 = √27
 */
const TEST1_ALTERNATIVE_ANSWERS: Record<number, string[]> = {
  1: ["$a_{12}=-35$"],
  4: ["$\\frac{4}{90}$"],
  5: ["$AB=\\sqrt{2}$"],
  6: ["$\\sqrt{27}$", "$T=3\\sqrt{3}$"],
};

/* ---------- Test: answers written inline after each prompt ---------- */
function parseTest(): MockTest {
  const file = FILES.test1;
  const ps = paras(load(file));
  // Merge continuation lines (non-list paragraphs) into the previous list item.
  const items: string[] = [];
  for (const p of ps) {
    if (p.list) items.push(p.text.trim());
    else if (items.length) items[items.length - 1] += " " + p.text.trim();
  }
  const questions = items.filter((t) => /j[oó]\s*v[aá]lasz/i.test(t));
  const testItems: TestItem[] = questions.map((raw, i) => {
    const [promptPart, rest] = raw.split(/(?:v[aá]laszok\s*:\s*)?j[oó]\s*v[aá]lasz\s*:/i);
    // The old document also lists wrong options ("más válaszok"); on the test the
    // student types the answer, so only the correct one is kept.
    const [correctPart] = rest.split(/m[aá]s\s*v[aá]laszok\s*:/i);
    const correct = normalizeAnswer(correctPart.replace(/,\s*$/, ""));
    if (!promptPart.trim()) warn(file, `${i + 1}. feladat: üres feladatszöveg`);
    if (!correct) warn(file, `${i + 1}. feladat: hiányzik a helyes válasz`);
    return {
      id: `teszt-1-1-${i + 1}`,
      number: i + 1,
      label: String(i + 1),
      topicId: topicByCode(`1.${i + 1}`).id,
      prompt: promptPart.trim(),
      answers: [correct, ...(TEST1_ALTERNATIVE_ANSWERS[i + 1] ?? [])],
    };
  });
  if (testItems.length !== 6) warn(file, `${testItems.length} feladat (6 kell)`);
  // The teacher's document is Part I; parts II–III are added later in the admin / by docx upload.
  return {
    id: "teszt-1",
    number: 1,
    title: "1. próbatétel",
    access: "free",
    parts: [
      { part: 1, items: testItems },
      { part: 2, items: [] },
      { part: 3, items: [] },
    ],
  };
}

/* ---------- Quizzes: questions as paragraphs, answers in a separate table ---------- */
function parseQuiz(code: keyof typeof FILES.quizzes): Quiz {
  const file = FILES.quizzes[code];
  const blocks = load(file);
  const tableIdx = blocks.findIndex((b) => b.type === "table");
  const before = paras(blocks.slice(0, tableIdx));
  const prompts = before
    .filter((p) => p.list || /^\s*\d+\s*[.)]/.test(p.text))
    .map((p) => p.text.trim())
    .filter((t) => !/^(\d+\.\s*)?kvíz\b/i.test(t))
    .map(stripNumbering)
    .filter(Boolean);

  const table = blocks[tableIdx];
  const rows = table && table.type === "table" ? table.rows.filter((r) => /^\d+\.?$/.test(r[0]?.trim() ?? "")) : [];
  if (rows.length !== prompts.length) warn(file, `${prompts.length} kérdés, de ${rows.length} válaszsor`);

  const topic = topicByCode(code);
  const questions = prompts.map((prompt, i) => {
    const row = rows[i] ?? [];
    const q: MCQuestion = {
      id: `kviz-${code.replace(".", "-")}-${i + 1}`,
      prompt,
      correct: normalizeAnswer(row[1] ?? ""),
      distractors: row.slice(2).map(normalizeAnswer).filter(Boolean),
    };
    checkQuestion(file, `${i + 1}. kérdés`, q);
    return q;
  });
  return { id: `kviz-${code.replace(".", "-")}`, topicId: topic.id, title: topic.title, questions, access: "free" };
}

/* ---------- Practice: list items or "N. feladat" headings, optional solutions section ---------- */
const ITEM_HEAD = /^\s*\d+\s*\.\s*(feladat|kérdés)\b/i;

function parsePractice(code: keyof typeof FILES.practice): PracticeSet {
  const file = FILES.practice[code];
  const ps = paras(load(file));
  const [, ...rest] = ps; // first paragraph is the document title
  const solIdx = rest.findIndex((p) => /megoldások/i.test(p.text));
  const main = solIdx >= 0 ? rest.slice(0, solIdx) : rest;
  const sols = solIdx >= 0 ? rest.slice(solIdx + 1) : [];

  const intro: string[] = [];
  const items: string[] = [];
  for (const p of main) {
    const head = p.list || ITEM_HEAD.test(p.text);
    if (head) items.push(stripNumbering(p.text));
    else if (items.length) items[items.length - 1] = `${items[items.length - 1]}\n${p.text.trim()}`.trim();
    else if (/[$=]/.test(p.text)) intro.push(p.text.trim()); // skip plain subtitles
  }

  // Solutions: "N. feladat: ..." heading, lines, "Végeredmény: X".
  const solutions = new Map<number, { answer?: string; lines: string[] }>();
  let current: number | null = null;
  for (const p of sols) {
    const m = p.text.match(/^\s*(\d+)\s*\.\s*feladat/i);
    if (m) {
      current = Number(m[1]);
      solutions.set(current, { lines: [] });
      continue;
    }
    if (current === null) continue;
    const s = solutions.get(current)!;
    const end = p.text.match(/^\s*végeredmény\s*:\s*(.*)$/i);
    if (end) s.answer = end[1].trim();
    else s.lines.push(p.text.trim().replace(/^•\s*/, ""));
  }

  const topic = topicByCode(code);
  const practiceItems: PracticeItem[] = items.map((prompt, i) => {
    const s = solutions.get(i + 1);
    return {
      id: `gyakorlo-${code.replace(".", "-")}-${i + 1}`,
      prompt,
      ...(s?.answer ? { answer: s.answer } : {}),
      ...(s?.lines.length ? { solution: s.lines.join("\n") } : {}),
    };
  });

  return {
    id: `gyakorlo-${code.replace(".", "-")}`,
    topicId: topic.id,
    title: topic.title,
    ...(intro.length ? { intro: intro.join("\n") } : {}),
    items: practiceItems,
    access: "free",
  };
}

/* ---------- Run ---------- */
const codes = ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"] as const;
const tests = [parseTest()];
const quizzes = codes.map(parseQuiz);
const practice = codes.map(parsePractice);

mkdirSync(OUT, { recursive: true });
const write = (name: string, data: unknown) =>
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify(data, null, 2) + "\n");
write("topics", TOPICS);
write("tests", tests);
write("quizzes", quizzes);
write("practice", practice);

console.log(
  `OK: ${TOPICS.length} témakör, ${tests.length} teszt (I. rész: ${tests[0].parts[0].items.length} feladat), ` +
    `${quizzes.reduce((n, q) => n + q.questions.length, 0)} kvízkérdés, ` +
    `${practice.reduce((n, p) => n + p.items.length, 0)} gyakorló feladat`,
);
if (warnings.length) {
  console.log(`\n${warnings.length} figyelmeztetés:`);
  for (const w of warnings) console.log("  - " + w);
}
