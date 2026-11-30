/** Debug: print the blocks of one or more .docx files. Usage: pnpm tsx scripts/dump-docx.ts <file...> */
import { readFileSync } from "node:fs";
import { readDocx } from "../lib/docx/read-docx";

for (const file of process.argv.slice(2)) {
  console.log(`\n######## ${file}`);
  for (const b of readDocx(readFileSync(file))) {
    if (b.type === "p") {
      if (b.text.trim() || b.hasImage) console.log(`${b.list ? "[L] " : ""}${b.hasImage ? "[IMG] " : ""}${b.text}`);
    } else {
      console.log("[TABLE]");
      for (const r of b.rows) console.log("  | " + r.join(" | "));
    }
  }
}
