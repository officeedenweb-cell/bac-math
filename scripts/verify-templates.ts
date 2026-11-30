/**
 * Round-trip test: data/*.json -> example docx (make-templates) -> importer.
 * The imported content must equal the source data, and blank templates must be rejected.
 * Usage: pnpm verify:templates
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readDocx } from "../lib/docx/read-docx";
import { parseTemplate, type ImportResult } from "../lib/docx/template";
import type { MockTest, PracticeSet, Quiz, Topic } from "../lib/content/types";
import topicsJson from "../data/topics.json";
import testsJson from "../data/tests.json";
import quizzesJson from "../data/quizzes.json";
import practiceJson from "../data/practice.json";
import { PELDA_KEPLET, PELDA_TESZT_II, PELDA_TESZT_III, type ExampleTestRow } from "../lib/docx/template-examples";
import { answerKindLabel, checkAnswer } from "../lib/answers/check";

const topics = topicsJson as Topic[];
const DIR = join(process.cwd(), "documents", "sablon");
const knownTopics = topics.map((t) => ({ code: t.code, title: t.title }));
const parse = (f: string) => parseTemplate(readDocx(readFileSync(join(DIR, f))), { knownTopics });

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
    console.log(`  ✗ ${f}: ${r.issues.map((i) => i.message).join("; ")}`);
  }
};

// Kvíz
{
  const src = (quizzesJson as Quiz[]).find((q) => q.id === "kviz-1-1")!;
  const r = parse("BACmath_Kviz_pelda.docx");
  noIssues("Kvíz", r);
  if (r.kind !== "kviz") throw new Error("Kvíz típus várt");
  eq("kvíz cím", r.title, src.title);
  eq("kvíz kérdésszám", r.questions.length, src.questions.length);
  src.questions.forEach((q, k) => {
    const g = r.questions[k];
    eq(`kvíz ${k + 1} feladat`, g?.prompt, q.prompt);
    eq(`kvíz ${k + 1} válaszok`, [g?.correct, ...(g?.distractors ?? [])], [q.correct, ...q.distractors]);
  });
}
// Teszt
{
  const src = (testsJson as MockTest[])[0];
  const r = parse("BACmath_Teszt_pelda.docx");
  noIssues("Teszt", r);
  if (r.kind !== "teszt") throw new Error("Teszt típus várt");
  eq("teszt szám", r.testNumber, src.number);
  eq("teszt rész", r.part, 1);
  src.parts.find((p) => p.part === 1)!.items.forEach((it, k) => {
    const g = r.items[k];
    eq(`teszt ${k + 1} jelölés`, g?.label, it.label);
    eq(`teszt ${k + 1} feladat`, g?.prompt, it.prompt);
    eq(`teszt ${k + 1} elfogadott válaszok`, g?.answers, it.answers);
    eq(`teszt ${k + 1} témakör`, g?.topicCode, topics.find((t) => t.id === it.topicId)!.code);
  });
}
// Gyakorló
{
  const src = (practiceJson as PracticeSet[]).find((p) => p.id === "gyakorlo-1-5")!;
  const r = parse("BACmath_Gyakorlo_pelda.docx");
  noIssues("Gyakorló", r);
  if (r.kind !== "gyakorlo") throw new Error("Gyakorló típus várt");
  eq("gyakorló képlet", r.intro, PELDA_KEPLET);
  src.items.forEach((it, k) => {
    const g = r.items[k];
    eq(`gyakorló ${k + 1}`, [g?.prompt, g?.answer, g?.solution], [it.prompt, it.answer, it.solution]);
  });
}
// Parts II–III: shared intro, matrices, functions, + C, a proof ("Levezetés") and a note to the student.
for (const [file, part, rows] of [
  ["BACmath_Teszt_pelda_II.docx", 2, PELDA_TESZT_II],
  ["BACmath_Teszt_pelda_III.docx", 3, PELDA_TESZT_III],
] as [string, number, ExampleTestRow[]][]) {
  const known = [...knownTopics, ...rows.map((r) => ({ code: r.topic, title: r.topic }))];
  const r = parseTemplate(readDocx(readFileSync(join(DIR, file))), { knownTopics: known });
  noIssues(file, r);
  if (r.kind !== "teszt") throw new Error("Teszt típus várt");
  eq(`${file} rész`, r.part, part);
  eq(`${file} feladatszám`, r.items.length, rows.length);
  rows.forEach((src, k) => {
    const g = r.items[k];
    eq(`${file} ${src.label} jelölés`, g?.label, src.label);
    eq(`${file} ${src.label} közös bevezető`, !!g?.intro, !!src.intro);
    eq(`${file} ${src.label} megjegyzés`, !!g?.hint, !!src.hint);
    eq(`${file} ${src.label} témakör`, g?.topicCode, src.topic);
    if (src.answers[0] === "Levezetés") {
      eq(`${file} ${src.label} levezetés`, g?.kind, "proof");
      eq(`${file} ${src.label} megoldás`, !!g?.solution, true);
    } else
      for (const a of src.answers) {
        // Through Word and back the LaTeX may be written differently – it must mean the same.
        eq(`${file} ${src.label} válasz (${a})`, checkAnswer(a.replace(/\$/g, ""), g?.answers ?? []) || checkAnswer(a, g?.answers ?? []), true);
        eq(`${file} ${src.label} felismert típus`, answerKindLabel(g?.answers[0] ?? ""), answerKindLabel(a));
      }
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
