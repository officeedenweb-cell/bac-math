/**
 * Round-trip test: example snapshot (lib/docx/examples.json) -> example docx (make-templates)
 * -> importer. The imported content must match the snapshot, and blank templates must be rejected.
 * Usage: pnpm verify:templates
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readDocx } from "../lib/docx/read-docx";
import { parseTemplate, type ImportResult } from "../lib/docx/template";
import { answerKindLabel, checkAnswer } from "../lib/answers/check";
import EXAMPLES from "../lib/docx/examples.json";

const DIR = join(process.cwd(), "documents", "sablon");
const knownTopics = EXAMPLES.topics;
const parse = (f: string) => parseTemplate(readDocx(readFileSync(join(DIR, f))), { knownTopics });
/** Through Word and back, LaTeX may be spelled differently ("\ " spaces, braces): compare without them. */
const loose = (s: string | undefined) => (s ?? "").replace(/\\ |\s|[{}]/g, "");

let failures = 0;
const eq = (label: string, got: unknown, want: unknown) => {
  const g = JSON.stringify(got ?? null);
  const w = JSON.stringify(want ?? null);
  if (g !== w) {
    failures++;
    console.log(`  ✗ ${label}\n      várt:  ${w}\n      kapott: ${g}`);
  }
};
const noIssues = (f: string, r: ImportResult) => {
  if (r.issues.length) {
    failures++;
    console.log(`  ✗ ${f}: ${r.issues.map((i) => `${i.row ?? ""} ${i.message}`).join("; ")}`);
  }
};

// Kvíz
{
  const src = EXAMPLES.quiz;
  const r = parse("BACmath_Kviz_pelda.docx");
  noIssues("Kvíz", r);
  if (r.kind !== "kviz") throw new Error("Kvíz típus várt");
  eq("kvíz cím", r.title, src.title);
  eq("kvíz témakör", r.topicCode, src.topic.code);
  eq("kvíz kérdésszám", r.questions.length, src.questions.length);
  src.questions.forEach((q, k) => {
    const g = r.questions[k];
    eq(`kvíz ${k + 1} feladat`, loose(g?.prompt), loose(q.prompt));
    eq(`kvíz ${k + 1} válaszok`, [g?.correct, ...(g?.distractors ?? [])].map(loose), [q.correct, ...q.wrong].map(loose));
  });
}

// Próbatétel: I, II, III
EXAMPLES.tests.forEach((src, i) => {
  const file = ["BACmath_Teszt_pelda.docx", "BACmath_Teszt_pelda_II.docx", "BACmath_Teszt_pelda_III.docx"][i];
  const r = parse(file);
  noIssues(file, r);
  if (r.kind !== "teszt") throw new Error("Teszt típus várt");
  eq(`${file} szám`, r.testNumber, src.number);
  eq(`${file} rész`, r.part, src.part);
  eq(`${file} feladatszám`, r.items.length, src.rows.length);
  src.rows.forEach((row, k) => {
    const g = r.items[k];
    const name = `${file} ${row.label}`;
    eq(`${name} jelölés`, g?.label, row.label);
    eq(`${name} témakör`, g?.topicCode, row.topic);
    eq(`${name} közös bevezető`, !!g?.intro, !!row.intro);
    eq(`${name} megjegyzés`, !!g?.hint, !!row.hint);
    if (row.answers[0] === "Levezetés") eq(`${name} levezetés`, g?.kind, "proof");
    else if (row.distractors.length) {
      eq(`${name} feleletválasztós`, g?.kind, "choice");
      eq(`${name} helyes válasz`, loose(g?.answers[0]), loose(row.answers[0]));
      eq(`${name} rossz válaszok`, (g?.distractors ?? []).map(loose), row.distractors.map(loose));
    } else
      for (const a of row.answers) {
        eq(`${name} beírós válasz (${a})`, checkAnswer(a, g?.answers ?? []), true);
        eq(`${name} felismert típus`, answerKindLabel(g?.answers[0] ?? ""), answerKindLabel(a));
      }
  });
});

// Gyakorló
{
  const src = EXAMPLES.practice;
  const r = parse("BACmath_Gyakorlo_pelda.docx");
  noIssues("Gyakorló", r);
  if (r.kind !== "gyakorlo") throw new Error("Gyakorló típus várt");
  eq("gyakorló témakör", r.topicCode, src.topic.code);
  eq("gyakorló feladatszám", r.items.length, src.items.length);
  eq("gyakorló képlet van", !!r.intro, true);
  src.items.forEach((it, k) => {
    const g = r.items[k];
    eq(`gyakorló ${k + 1}`, [g?.prompt, g?.answer, g?.solution].map(loose), [it.prompt, it.answer, it.solution].map(loose));
  });
}

// Blank templates must be rejected (no rows filled in).
for (const f of ["BACmath_Kviz_sablon.docx", "BACmath_Teszt_sablon.docx", "BACmath_Gyakorlo_sablon.docx"]) {
  const r = parse(f);
  if (!r.issues.some((i) => i.level === "error")) {
    failures++;
    console.log(`  ✗ ${f}: az üres sablont el kellett volna utasítani`);
  }
}

console.log(failures ? `\n${failures} eltérés` : "OK – a sablonok oda-vissza konvertálása hibátlan.");
process.exit(failures ? 1 : 0);
