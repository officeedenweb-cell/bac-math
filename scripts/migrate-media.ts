/**
 * One-off: copies files that were uploaded before Supabase Storage was set up
 * (they sit in public/media) into the Supabase Storage bucket (needs all S3_* variables). The documents keep their
 * id, so every test item / resource that uses them stays linked.
 * Note: Payload removes the local copy once it is in the bucket (replacing a
 * document's file deletes the old one), so keep the originals elsewhere.
 *
 * Usage: pnpm migrate:media
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { getPayload } from "payload";
import config from "../payload.config";

async function main() {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({ collection: "media", limit: 1000, depth: 0, overrideAccess: true });
  if (!docs.length) return console.log("A Médiatár üres – nincs mit átmásolni.");

  let copied = 0;
  for (const doc of docs) {
    const local = join(process.cwd(), "public", "media", doc.filename ?? "");
    if (!doc.filename || !existsSync(local)) {
      console.log(`– ${doc.filename ?? doc.id}: nincs helyi fájl (már a tárhelyen van, vagy hiányzik)`);
      continue;
    }
    // Re-saving the document with its file uploads it through the storage adapter (Supabase).
    const updated = await payload.update({ collection: "media", id: doc.id, data: {}, filePath: local, overrideAccess: true });
    console.log(`✓ ${doc.filename} → bucket${updated.filename !== doc.filename ? ` (új név: ${updated.filename})` : ""}`);
    copied++;
  }
  console.log(`\nKész: ${copied} fájl átmásolva a Supabase Storage-ba. A helyi példányokat a Payload eltávolította (az eredetik maradjanak meg máshol).`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
