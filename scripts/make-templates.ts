/**
 * Writes the docx upload templates to documents/sablon/ (blank + filled example for
 * each kind), with the topic list of data/topics.json. The admin's "Docx feltöltés"
 * page builds the same files on download, with the current topics from the database.
 *
 * Usage: pnpm make:templates
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildCheatSheet, buildTemplate, CHEATSHEET_NAME, TEMPLATE_NAMES } from "../lib/docx/build-templates";
import type { Topic } from "../lib/content/types";
import topicsJson from "../data/topics.json";

const topics = (topicsJson as Topic[]).map((t) => ({ code: t.code, title: t.title }));
const OUT = join(process.cwd(), "documents", "sablon");
mkdirSync(OUT, { recursive: true });
for (const name of TEMPLATE_NAMES) writeFileSync(join(OUT, name), buildTemplate(name, topics));
writeFileSync(join(OUT, CHEATSHEET_NAME), buildCheatSheet());
console.log(`${TEMPLATE_NAMES.length + 1} fájl: ${OUT}`);
