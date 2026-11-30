/**
 * Topic codes and how an uploaded docx finds (or creates) its topic.
 * Usage: pnpm test:topics
 */
import { compareTopicCodes, isTopicCode, nextTopicCode } from "../lib/content/topic-code";
import type { Block } from "../lib/docx/read-docx";
import { parseTemplate } from "../lib/docx/template";

let failures = 0;
const eq = (label: string, got: unknown, want: unknown) => {
  const g = JSON.stringify(got ?? null);
  const w = JSON.stringify(want ?? null);
  if (g !== w) {
    failures++;
    console.log(`  ✗ ${label}\n      várt:  ${w}\n      kapott: ${g}`);
  }
};

// ---- Codes ----
eq("következő 1.6 után", nextTopicCode(["1.1", "1.6", "1.3"]), "1.7");
eq("következő 1.9 után", nextTopicCode(["1.9"]), "2.0");
eq("következő 9.9 után", nextTopicCode(["9.9", "2.0"]), "10.0");
eq("első kód", nextTopicCode([]), "1.0");
eq("érvényes 10.0", isTopicCode("10.0"), true);
eq("érvényes „1.5.” (pont a végén)", isTopicCode("1.5."), true);
eq("érvénytelen 1.10", isTopicCode("1.10"), false);
eq("érvénytelen 1", isTopicCode("1"), false);
eq("szám szerinti sorrend", ["10.0", "2.0", "1.9", "2.1"].sort(compareTopicCodes), ["1.9", "2.0", "2.1", "10.0"]);

// ---- Docx topic resolution ----
const known = [
  { code: "1.1", title: "Számtani haladvány" },
  { code: "1.9", title: "Logaritmusok" },
];
const docWith = (meta: Record<string, string>): Block[] => [
  ...Object.entries({ Típus: "Gyakorló", Cím: "Próba", ...meta }).map(
    ([k, v]): Block => ({ type: "p", text: `${k}: ${v}`, list: false, hasImage: false }),
  ),
  { type: "table", rows: [["Sorszám", "Feladat"], ["1", "Számítsd ki: 2+2"]] },
];
const parse = (meta: Record<string, string>) => {
  const r = parseTemplate(docWith(meta), { knownTopics: known });
  if (r.kind !== "gyakorlo") throw new Error("gyakorló várt");
  return {
    code: r.topicCode,
    newTopic: r.newTopic ?? null,
    errors: r.issues.filter((i) => i.level === "error").length,
    warnings: r.issues.filter((i) => i.level === "warning").length,
  };
};

eq("csak kód, létező", parse({ Témakör: "1.1" }), { code: "1.1", newTopic: null, errors: 0, warnings: 0 });
eq("csak kód, nem létező → hiba", parse({ Témakör: "3.4" }).errors, 1);
eq("csak név, létező (kis/nagybetű mindegy)", parse({ "Témakör neve": "számtani  haladvány" }), {
  code: "1.1",
  newTopic: null,
  errors: 0,
  warnings: 0,
});
eq("csak név, új → következő kód (1.9 után 2.0)", parse({ "Témakör neve": "Mértani haladvány" }), {
  code: "2.0",
  newTopic: { code: "2.0", title: "Mértani haladvány" },
  errors: 0,
  warnings: 0,
});
eq("kód + egyező név", parse({ Témakör: "1.1", "Témakör neve": "Számtani haladvány" }).warnings, 0);
eq("kód + eltérő név → a kód számít, figyelmeztetés", parse({ Témakör: "1.1", "Témakör neve": "Mértani haladvány" }), {
  code: "1.1",
  newTopic: null,
  errors: 0,
  warnings: 1,
});
eq("új kód + új név → új témakör ezzel a kóddal", parse({ Témakör: "4.2", "Témakör neve": "Vektorok" }).newTopic, {
  code: "4.2",
  title: "Vektorok",
});
eq("új kód + létező név → a név témaköre, figyelmeztetés", parse({ Témakör: "4.2", "Témakör neve": "Logaritmusok" }), {
  code: "1.9",
  newTopic: null,
  errors: 0,
  warnings: 1,
});
eq("se kód, se név → hiba", parse({}).errors, 1);

console.log(failures ? `\n${failures} hiba` : "OK – témakör-kódok és -felismerés helyes.");
process.exit(failures ? 1 : 0);
