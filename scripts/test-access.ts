/**
 * Integration test of the teacher → students access flow, against a throwaway
 * SQLite database with the real Payload collections and hooks:
 *   teacher creates a group with emails → accounts + invite emails with a
 *   one-time "set your password" link → student sets a password → access rules.
 * Usage: pnpm test:access
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sqliteAdapter } from "@payloadcms/db-sqlite";
import { buildConfig, getPayload, type EmailAdapter, type SendEmailOptions } from "payload";
import { canAccess, computeAccess } from "../lib/access/compute";
import { FamilyError, inviteParent } from "../lib/access/family";
import { resolveViewer } from "../lib/access/viewer";
import { upsertQuiz, upsertTestPart, upsertTopic } from "../lib/import/upsert";
import { quizQuestionId, testItemId } from "../lib/content/ids";
import { AttemptError, recordQuizAttempt, recordTestAttempt } from "../lib/results/record";
import type { User } from "../payload-types";
import { appConfig } from "../payload/config";

const outbox: SendEmailOptions[] = [];
const captureEmail: EmailAdapter = () => ({
  name: "capture",
  defaultFromAddress: "test@bacmath.local",
  defaultFromName: "BACmath",
  sendEmail: async (m) => {
    outbox.push(m);
    return { ok: true };
  },
});

let failures = 0;
let passed = 0;
function check(label: string, ok: boolean, detail?: unknown) {
  if (ok) passed++;
  else {
    failures++;
    console.log(`  ✗ ${label}${detail !== undefined ? ` – ${JSON.stringify(detail)}` : ""}`);
  }
}
/** The one-time token from the "set your password" link in an email. */
const tokenIn = (m: SendEmailOptions) => /\/jelszo-beallitasa\?token=([A-Za-z0-9%._-]+)/.exec(String(m.html))?.[1] ?? "";
const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const dir = mkdtempSync(join(tmpdir(), "bacmath-test-"));
  const payload = await getPayload({
    config: buildConfig(
      appConfig({ secret: "test-secret", email: captureEmail, db: sqliteAdapter({ client: { url: `file:${join(dir, "test.db")}` } }) }),
    ),
  });
  const userById = async (id: number | string) =>
    (await payload.findByID({ collection: "users", id, overrideAccess: true, showHiddenFields: true })) as User & {
      resetPasswordExpiration?: string | null;
    };
  const loginWorks = async (email: string, password: string) => {
    try {
      return !!(await payload.login({ collection: "users", data: { email, password } })).token;
    } catch {
      return false;
    }
  };

  // --- Content: two premium topics, one free; one premium test
  const t1 = await upsertTopic(payload, { code: "1.1", title: "Számtani haladvány", slug: "szamtani-haladvany", access: "free" });
  const t5 = await upsertTopic(payload, { code: "1.5", title: "Szakasz hossza", slug: "szakasz-hossza", access: "premium" });
  await upsertTopic(payload, { code: "1.6", title: "A háromszög területe", slug: "haromszog-terulete", access: "premium" });
  const test2 = await upsertTestPart(payload, {
    number: 2,
    title: "2. próbatétel",
    access: "premium",
    part: 1,
    items: [{ topicId: t1.id, prompt: "x", answers: ["1"] }],
  });

  const teacher = (await payload.create({
    collection: "users",
    data: { email: "tanarno@iskola.ro", password: "tanar-jelszo-1", role: "admin", plan: "free" },
    overrideAccess: true,
  })) as User;

  // 1) Invalid email in the list: rejected, nobody is emailed
  let rejected = false;
  try {
    await payload.create({ collection: "groups", data: { name: "Hibás", scope: "all", emails: "jo@diak.ro\nnem-email" }, user: teacher, overrideAccess: false });
  } catch (e) {
    rejected = /Érvénytelen e-mail cím: nem-email/.test(String((e as Error).message) + JSON.stringify((e as { data?: unknown }).data ?? ""));
  }
  check("érvénytelen e-mail cím hibát ad", rejected);
  check("hibás listánál nem megy ki levél", outbox.length === 0, outbox.length);

  // 2) Teacher creates a group (selected: topic 1.5 + test 2); messy input is normalised
  const group = await payload.create({
    collection: "groups",
    data: {
      name: "12. B – 2026",
      scope: "selected",
      topics: [Number(t5.id)],
      tests: [Number(test2.id)],
      emails: "Anna.Kovacs@Diak.ro\nbela@diak.ro \n\nanna.kovacs@diak.ro\n csilla@diak.ro",
    },
    user: teacher,
    overrideAccess: false,
  });
  check("e-mailek normalizálva (kisbetű, duplikátum nélkül)", group.emails === "anna.kovacs@diak.ro\nbela@diak.ro\ncsilla@diak.ro", group.emails);
  check("diákok száma = 3", group.memberCount === 3, group.memberCount);
  check("3 meghívó levél", outbox.length === 3, outbox.map((m) => m.to));
  check("napló: 3 új fiók", /Új fiók, jelszóbeállító link elküldve \(3\)/.test(group.lastInvite ?? ""), group.lastInvite);

  const annaMail = outbox.find((m) => m.to === "anna.kovacs@diak.ro")!;
  const annaToken = decodeURIComponent(tokenIn(annaMail));
  check("a levélben jelszóbeállító link van", annaToken.length >= 20, annaToken);
  check("a levélben NINCS jelszó", !/jelszó:/i.test(String(annaMail.text)) && !/Ideiglenes/i.test(String(annaMail.html)));
  check("a levél magyar, benne a csoport neve", annaMail.subject === "Hozzáférést kaptál a BACmath felkészítőhöz" && /12\. B – 2026/.test(String(annaMail.html)));
  check("minden diák más linket kap", new Set(outbox.map(tokenIn)).size === 3);

  const annaId = (await payload.find({ collection: "users", where: { email: { equals: "anna.kovacs@diak.ro" } }, overrideAccess: true })).docs[0].id;
  let anna = await userById(annaId);
  const validFor = new Date(anna.resetPasswordExpiration ?? 0).getTime() - Date.now();
  check("a meghívó link kb. 7 napig érvényes", validFor > 6.9 * DAY && validFor <= 7 * DAY, Math.round(validFor / DAY));
  check("a fiók diák szerepkörű, ingyenes csomaggal", anna.role === "student" && anna.plan === "free", [anna.role, anna.plan]);

  // 3) Student sets a password with the link → logged in (token), can log in with it later
  const reset = await payload.resetPassword({ collection: "users", data: { token: annaToken, password: "AnnaJelszava9" }, overrideAccess: true });
  check("a linkkel beállított jelszó után be van lépve", !!reset.token);
  check("ugyanazzal a jelszóval később is be lehet lépni", await loginWorks("anna.kovacs@diak.ro", "AnnaJelszava9"));
  let reused = true;
  try {
    await payload.resetPassword({ collection: "users", data: { token: annaToken, password: "MasikJelszo9" }, overrideAccess: true });
  } catch {
    reused = false;
  }
  check("a link csak egyszer használható", !reused);
  check("a második (elutasított) próbálkozás nem írta felül a jelszót", await loginWorks("anna.kovacs@diak.ro", "AnnaJelszava9"));

  const authed = await payload.auth({ headers: new Headers({ Authorization: `JWT ${reset.token}` }) });
  check("a token alapján a szerver felismeri a diákot", authed.user?.email === "anna.kovacs@diak.ro");

  // 4) Student cannot raise their own role/plan, nor clear a staff-forced password change without changing it
  anna = await userById(annaId);
  await payload.update({ collection: "users", id: annaId, data: { role: "admin", plan: "full" } as never, user: anna, overrideAccess: false });
  anna = await userById(annaId);
  check("a diák nem adhat magának admin szerepet / teljes csomagot", anna.role === "student" && anna.plan === "free", [anna.role, anna.plan]);
  await payload.update({ collection: "users", id: annaId, data: { mustChangePassword: true }, user: teacher, overrideAccess: false });
  anna = await userById(annaId);
  await payload.update({ collection: "users", id: annaId, data: { mustChangePassword: false }, user: anna, overrideAccess: false });
  check("a tanár által kért jelszócsere jelszó nélkül nem kapcsolható ki", (await userById(annaId)).mustChangePassword === true);
  await payload.update({ collection: "users", id: annaId, data: { password: "AnnaUjJelszava10" }, user: anna, overrideAccess: false });
  check("jelszócserével a kényszer megszűnik", (await userById(annaId)).mustChangePassword === false);

  // 5) "Forgot password": our Hungarian email linking to the website, valid 1 hour; also clears a forced change
  await payload.update({ collection: "users", id: annaId, data: { mustChangePassword: true }, user: teacher, overrideAccess: false });
  outbox.length = 0;
  await payload.forgotPassword({ collection: "users", data: { email: "anna.kovacs@diak.ro" } });
  const resetMail = outbox[0];
  check("elfelejtett jelszó: levél kiment", outbox.length === 1 && resetMail?.to === "anna.kovacs@diak.ro", outbox.map((m) => m.to));
  check("elfelejtett jelszó: magyar tárgy, a weboldalra mutató link", resetMail?.subject === "Új jelszó beállítása – BACmath" && !!tokenIn(resetMail), resetMail?.subject);
  const resetValid = new Date((await userById(annaId)).resetPasswordExpiration ?? 0).getTime() - Date.now();
  check("elfelejtett jelszó link kb. 1 óráig érvényes", resetValid > 55 * 60 * 1000 && resetValid <= 60 * 60 * 1000, Math.round(resetValid / 60000));
  await payload.resetPassword({ collection: "users", data: { token: decodeURIComponent(tokenIn(resetMail)), password: "AnnaHarmadik11" }, overrideAccess: true });
  check("linkes jelszóbeállítás után nincs jelszócsere-kényszer", (await userById(annaId)).mustChangePassword === false);
  check("a régi jelszó már nem működik", !(await loginWorks("anna.kovacs@diak.ro", "AnnaUjJelszava10")));
  check("az új jelszó működik", await loginWorks("anna.kovacs@diak.ro", "AnnaHarmadik11"));
  outbox.length = 0;
  await payload.forgotPassword({ collection: "users", data: { email: "nincs-ilyen@diak.ro" } }).catch(() => {});
  check("nem létező címre nem megy levél", outbox.length === 0, outbox.length);

  // 6) Access: selected scope → topic 1.5 and test 2 open, topic 1.6 closed, free content open
  const v = await resolveViewer(payload, await userById(annaId));
  check("csoport neve látszik a diáknál", v.access.groups.includes("12. B – 2026"), v.access.groups);
  check("ingyenes tartalom elérhető", canAccess(v.access, { access: "free", topicId: "szamtani-haladvany" }));
  check("kiválasztott prémium témakör (1.5) elérhető", canAccess(v.access, { access: "premium", topicId: "szakasz-hossza" }));
  check("kiválasztott prémium próbatétel (2.) elérhető", canAccess(v.access, { access: "premium", testNumber: 2 }));
  check("nem kiválasztott prémium témakör (1.6) zárva", !canAccess(v.access, { access: "premium", topicId: "haromszog-terulete" }));
  check("nem kiválasztott próbatétel (3.) zárva", !canAccess(v.access, { access: "premium", testNumber: 3 }));

  // 7) A self-registered student outside any group sees only free content
  const zoe = (await payload.create({ collection: "users", data: { email: "zoe@mashol.ro", password: "zoe-jelszo-1", role: "student", plan: "free" } })) as User;
  const vz = await resolveViewer(payload, zoe);
  check("önállóan regisztrált diáknál nincs jelszócsere-kényszer", zoe.mustChangePassword === false);
  check("csoporton kívüli diák: prémium zárva", !canAccess(vz.access, { access: "premium", topicId: "szakasz-hossza" }));

  // 8) Students cannot read groups (other students' emails)
  let forbidden = false;
  try {
    await payload.find({ collection: "groups", user: await userById(annaId), overrideAccess: false });
  } catch (e) {
    forbidden = (e as { status?: number }).status === 403;
  }
  check("diák nem láthatja a csoportokat (403)", forbidden);

  // 9) Second group (scope "all"): new address gets a link, existing account only a notice
  outbox.length = 0;
  const all = await payload.create({
    collection: "groups",
    data: { name: "Teljes hozzáférés", scope: "all", emails: "zoe@mashol.ro\ndani@diak.ro" },
    user: teacher,
    overrideAccess: false,
  });
  check("meglévő fiók értesítést kap link nélkül", outbox.some((m) => m.to === "zoe@mashol.ro" && !tokenIn(m)));
  check("új cím jelszóbeállító linket kap", outbox.some((m) => m.to === "dani@diak.ro" && !!tokenIn(m)));
  check("napló: 1 új, 1 értesített", /\(1\): dani@diak\.ro/.test(all.lastInvite ?? "") && /\(1\): zoe@mashol\.ro/.test(all.lastInvite ?? ""), all.lastInvite);
  check("a meghívott, de még jelszót nem állító diák nem tud belépni", !(await loginWorks("dani@diak.ro", "")) && !(await loginWorks("dani@diak.ro", "dani@diak.ro")));
  const vz2 = await resolveViewer(payload, zoe);
  check("„minden anyag” csoport: minden elérhető", vz2.access.all && canAccess(vz2.access, { access: "premium", topicId: "haromszog-terulete" }));

  // 10) Saving again sends nothing; removing an email revokes access
  outbox.length = 0;
  await payload.update({ collection: "groups", id: all.id, data: { name: "Teljes hozzáférés (2026)" }, user: teacher, overrideAccess: false });
  check("újramentéskor nem megy ki újra levél", outbox.length === 0, outbox.length);
  await payload.update({ collection: "groups", id: all.id, data: { emails: "dani@diak.ro" }, user: teacher, overrideAccess: false });
  const vz3 = await resolveViewer(payload, zoe);
  check("törölt cím: a hozzáférés megszűnik", !vz3.access.all && !canAccess(vz3.access, { access: "premium", topicId: "haromszog-terulete" }));

  // 12) Parents: on the student's line in a group, and invited by the student
  outbox.length = 0;
  const fam = await payload.create({
    collection: "groups",
    data: {
      name: "Családok",
      scope: "selected",
      topics: [Number(t5.id)],
      emails: "Eszter@diak.ro, Anya@Gmail.com\nferi@diak.ro, anya@gmail.com, apa@yahoo.com",
    },
    user: teacher,
    overrideAccess: false,
  });
  check("a szülők a diák sorában maradnak (normalizálva)", fam.emails === "eszter@diak.ro, anya@gmail.com\nferi@diak.ro, anya@gmail.com, apa@yahoo.com", fam.emails);
  check("a csoport tagjai csak a diákok (2)", fam.memberCount === 2, fam.memberCount);
  const anya = (await payload.find({ collection: "users", where: { email: { equals: "anya@gmail.com" } }, overrideAccess: true })).docs[0] as User;
  check("a szülő Szülő szerepkörű fiókot kap", anya?.role === "parent", anya?.role);
  check("egy szülő, két gyerek (egy fiók)", (anya?.children ?? []).length === 2, anya?.children);
  const anyaMails = outbox.filter((m) => m.to === "anya@gmail.com");
  check("a szülő meghívót, majd a 2. gyereknél értesítést kap", anyaMails.length === 2 && /Szülői hozzáférés/.test(anyaMails[0].subject ?? ""), anyaMails.map((m) => m.subject));
  check("a szülő levelében jelszóbeállító link van", !!tokenIn(anyaMails[0]));
  check("napló: 3 szülő-kapcsolat", /Szülő értesítve \(3\)/.test(fam.lastInvite ?? ""), fam.lastInvite);
  const vAnya = await resolveViewer(payload, anya);
  check("a szülő látja, amit a gyereke (1.5 témakör)", canAccess(vAnya.access, { access: "premium", topicId: "szakasz-hossza" }));
  check("a szülő fiókjában a 2 gyerek", vAnya.family.length === 2, vAnya.family.map((c) => c.email));
  const eszter = (await payload.find({ collection: "users", where: { email: { equals: "eszter@diak.ro" } }, overrideAccess: true })).docs[0] as User;
  const vEszter = await resolveViewer(payload, eszter);
  check("a diák látja a szüleit", vEszter.family.map((p) => p.email).join() === "anya@gmail.com", vEszter.family);

  outbox.length = 0;
  const dani = (await payload.find({ collection: "users", where: { email: { equals: "dani@diak.ro" } }, overrideAccess: true })).docs[0] as User;
  check("a diák maga is meghívhatja a szülőjét", (await inviteParent(payload, dani, "Dani.Anyja@Mail.ro")) === "created" && outbox.length === 1);
  check("ugyanaz a meghívás másodszor: nincs teendő", (await inviteParent(payload, dani, "dani.anyja@mail.ro")) === "already" && outbox.length === 1);
  let refused = false;
  try {
    await inviteParent(payload, dani, "eszter@diak.ro");
  } catch (e) {
    refused = e instanceof FamilyError;
  }
  check("diák címe nem lehet szülő", refused);

  // 13) End dates: a group or a full plan stops at its end date (inclusive)
  const today = new Date();
  const day = (offset: number) => new Date(today.getTime() + offset * DAY).toISOString();
  await payload.update({ collection: "groups", id: fam.id, data: { validUntil: day(-1) }, user: teacher, overrideAccess: false });
  check("lejárt csoport: nincs hozzáférés", !canAccess((await resolveViewer(payload, eszter)).access, { access: "premium", topicId: "szakasz-hossza" }));
  await payload.update({ collection: "groups", id: fam.id, data: { validUntil: today.toISOString() }, user: teacher, overrideAccess: false });
  check("a lejárat napján még él", canAccess((await resolveViewer(payload, eszter)).access, { access: "premium", topicId: "szakasz-hossza" }));
  const planUser = { email: "x@mashol.ro", role: "student", plan: "full" };
  check("Teljes csomag dátum nélkül: korlátlan", computeAccess(planUser, []).all);
  check("Teljes csomag lejárt dátummal: ingyenes", !computeAccess({ ...planUser, planValidUntil: day(-2) }, []).all);
  check("Teljes csomag élő dátummal: minden", computeAccess({ ...planUser, planValidUntil: day(30) }, []).all);

  // 11) Results: graded again on the server and stored item by item
  const t3 = await upsertTestPart(payload, {
    number: 3,
    title: "3. próbatétel",
    part: 1,
    items: [
      { topicId: t1.id, prompt: "a12?", answers: ["-35", "$a_{12}=-35$"] },
      { topicId: t5.id, prompt: "AB?", answers: ["$\\sqrt{2}$"] },
      { topicId: t5.id, prompt: "Igazold", answers: ["AB = BC = 10"] },
    ],
  });
  const t3doc = await payload.findByID({ collection: "tests", id: t3.id, depth: 0, overrideAccess: true });
  const ids3 = (t3doc.part1?.items ?? []).map((it, i) => testItemId(3, 1, it.id, i));
  const saved = await recordTestAttempt(payload, annaId, {
    testNumber: 3,
    mode: "part",
    answers: [
      { id: ids3[0], answer: "-35" },
      { id: ids3[1], answer: "sqrt(2)" },
      { id: ids3[2], answer: "BC = BA = 9" },
      { id: "teszt-3-1-nemletezik", answer: "1" },
    ],
    startedAt: new Date(Date.now() - 90_000).toISOString(),
  });
  check("próbatétel-eredmény: a szerver pontoz (2 / 3)", saved.score === 2 && saved.total === 3 && saved.percent === 67, [saved.score, saved.total, saved.percent]);
  check("feladatonként mentve, témakörrel", saved.items?.length === 3 && saved.items?.[2]?.correct === false && saved.items?.[2]?.given === "BC = BA = 9");
  check("az ismeretlen feladat kimarad", !saved.items?.some((i) => i.itemId === "teszt-3-1-nemletezik"));
  check("időtartam mérve (~90 mp)", (saved.durationSec ?? 0) >= 89 && (saved.durationSec ?? 0) <= 120, saved.durationSec);
  check("cím: „3. próbatétel – I. rész”", saved.title === "3. próbatétel – I. rész", saved.title);

  const quiz = await upsertQuiz(payload, {
    topicId: t1.id,
    title: "Kvíz",
    questions: [
      { prompt: "1+1", correct: "2", distractors: ["1", "3", "4"] },
      { prompt: "2+2", correct: "4", distractors: ["1", "3", "5"] },
    ],
  });
  const qdoc = await payload.findByID({ collection: "quizzes", id: quiz.id, depth: 0, overrideAccess: true });
  const qids = (qdoc.questions ?? []).map((x, i) => quizQuestionId(qdoc.id, x.id, i));
  const qres = await recordQuizAttempt(payload, annaId, {
    quizId: String(qdoc.id),
    answers: [
      { id: qids[0], chosen: "2" },
      { id: qids[1], chosen: null },
    ],
  });
  check("kvíz-eredmény: 1 / 2, a kihagyott hibás", qres.score === 1 && qres.total === 2 && qres.kind === "quiz", [qres.score, qres.total]);
  const mixed = await recordQuizAttempt(payload, annaId, { quizId: "vegyes-kviz", answers: [{ id: qids[1], chosen: "4" }] });
  check("vegyes kvíz: a kérdés kvízét is megtalálja", mixed.kind === "mixed" && mixed.score === 1 && /^Vegyes kvíz \(1\.1\)$/.test(mixed.title ?? ""), mixed.title);

  let badRejected = false;
  try {
    await recordTestAttempt(payload, annaId, { testNumber: 3, mode: "part", answers: [{ id: "x", answer: "1" }] });
  } catch (e) {
    badRejected = e instanceof AttemptError;
  }
  check("csak ismeretlen feladatokkal: elutasítva", badRejected);

  const annaUser = await userById(annaId);
  let studentCreate = false;
  try {
    await payload.create({ collection: "results", data: { user: annaId, kind: "test", score: 99, total: 1 }, user: annaUser, overrideAccess: false });
    studentCreate = true;
  } catch {}
  check("diák nem írhat közvetlenül eredményt", !studentCreate);
  let studentRead = true;
  try {
    const r = await payload.find({ collection: "results", user: annaUser, overrideAccess: false });
    studentRead = r.docs.length > 0;
  } catch {
    studentRead = false;
  }
  check("diák nem olvassa mások eredményeit", !studentRead);
  const teacherRead = await payload.find({ collection: "results", user: teacher, overrideAccess: false });
  check("tanár látja az eredményeket", teacherRead.totalDocs === 3, teacherRead.totalDocs);
  await payload.delete({ collection: "users", id: annaId, overrideAccess: true });
  const left = await payload.count({ collection: "results", overrideAccess: true });
  check("törölt diák eredményei is törlődnek", left.totalDocs === 0, left.totalDocs);

  console.log(failures ? `\n${failures} hiba, ${passed} rendben` : `OK – mind a ${passed} ellenőrzés sikeres.`);
  console.log(`\nMinta meghívó levél (szöveges változat):\n${"-".repeat(60)}\n${annaMail.text}\n${"-".repeat(60)}`);
  process.exit(failures ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
