/**
 * Database backup: a full pg_dump of the Supabase database into backups/ (not in git).
 *
 *   pnpm backup
 *
 * Needs Docker (Docker Desktop running): pg_dump runs in the official postgres:17 image,
 * so nothing has to be installed. Uses DATABASE_URI from .env, switched to the session
 * pooler port (5432), which pg_dump needs. The password is passed only as an environment
 * variable to the container, never printed.
 *
 * Restore (only when really needed – it overwrites the database!):
 *   docker run --rm -i -e DB="<connection string, port 5432>" postgres:17-alpine \
 *     sh -c 'pg_restore --clean --if-exists --no-owner --no-privileges -d "$DB"' < backups/<file>.dump
 */
import { execFileSync, spawn } from "node:child_process";
import { createWriteStream, mkdirSync, statSync, unlinkSync } from "node:fs";

const uri = process.env.DATABASE_URI;
if (!uri) throw new Error("Hiányzik a DATABASE_URI a .env fájlból.");
const session = uri.replace(/:6543\//, ":5432/");
const stamp = new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
try {
  execFileSync("docker", ["info"], { stdio: "ignore" });
} catch {
  console.error("A Docker nem fut. Indítsd el a Docker Desktopot, várd meg, amíg elindul, majd futtasd újra: pnpm backup");
  process.exit(1);
}
mkdirSync("backups", { recursive: true });
const file = `backups/adatbazis-${stamp}.dump`;

const out = createWriteStream(file);
const p = spawn("docker", ["run", "--rm", "-e", "DB", "postgres:17-alpine", "sh", "-c", 'pg_dump --format=custom --no-owner --no-privileges -d "$DB"'], {
  env: { ...process.env, DB: session },
  stdio: ["ignore", "pipe", "inherit"],
});
p.stdout.pipe(out);
p.on("close", (code) => {
  out.close(() => {
    if (code !== 0) {
      unlinkSync(file); // no empty / half-written backup left behind
      console.error(`A mentés nem sikerült (kód: ${code}). A fenti hibaüzenet mondja meg, miért.`);
      process.exit(1);
    }
    console.log(`Mentés kész: ${file} (${(statSync(file).size / 1048576).toFixed(1)} MB)`);
  });
});
