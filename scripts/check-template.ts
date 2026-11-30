/**
 * Validates a filled-in template the same way the admin importer will,
 * and prints a preview. Usage: pnpm check:template <file.docx...>
 */
import { readFileSync } from "node:fs";
import { readDocx } from "../lib/docx/read-docx";
import { parseTemplate } from "../lib/docx/template";
import topics from "../data/topics.json";

const knownTopics = topics.map((t) => ({ code: t.code, title: t.title }));

for (const file of process.argv.slice(2)) {
  const res = parseTemplate(readDocx(readFileSync(file)), { knownTopics });
  console.log(`\n=== ${file}\nTípus: ${res.kind}  Cím: ${res.title}`);
  if (res.kind === "kviz" || res.kind === "gyakorlo") console.log(`Témakör: ${res.topicCode}`);
  if (res.kind === "teszt") console.log(`Teszt száma: ${res.testNumber}, rész: ${res.part}`);
  const rows = res.kind === "kviz" ? res.questions : res.kind === null ? [] : res.items;
  for (const r of rows) console.log("  •", JSON.stringify(r));
  const errors = res.issues.filter((i) => i.level === "error");
  for (const i of res.issues) console.log(`  ${i.level === "error" ? "HIBA" : "Figyelem"}${i.row ? ` (${i.row}. sor)` : ""}: ${i.message}`);
  console.log(errors.length ? `-> ${errors.length} hiba, nem importálható` : "-> importálható");
}
