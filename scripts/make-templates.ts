/**
 * Writes the docx upload templates to documents/sablon/ (blank + filled examples for
 * each kind), with the topic list of the example snapshot (lib/docx/examples.json).
 * The admin's "Feltöltés" page builds the same files on download, with the current
 * topics from the database.
 *
 * Usage: pnpm make:templates
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildCheatSheet, buildTemplate, CHEATSHEET_NAME, TEMPLATE_NAMES } from "../lib/docx/build-templates";
import EXAMPLES from "../lib/docx/examples.json";

const OUT = join(process.cwd(), "documents", "sablon");
mkdirSync(OUT, { recursive: true });
for (const name of TEMPLATE_NAMES) writeFileSync(join(OUT, name), buildTemplate(name, EXAMPLES.topics));
writeFileSync(join(OUT, CHEATSHEET_NAME), buildCheatSheet());
console.log(`${TEMPLATE_NAMES.length + 1} fájl: ${OUT}`);
