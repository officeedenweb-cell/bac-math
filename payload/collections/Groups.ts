import type { CollectionAfterChangeHook, CollectionConfig } from "payload";
import { formatMembers, generatePassword, parseMembers } from "../../lib/access/compute";
import { inviteParent } from "../../lib/access/family";
import { accessGrantedEmail, INVITE_LINK_DAYS, inviteEmail } from "../../lib/email/templates";
import { isStaff } from "../access";

/**
 * Invites what is new in this save – students and their parents:
 *   - a new student address → a student account + a one-time "set your password"
 *     email (valid INVITE_LINK_DAYS days; no password in the email); an existing
 *     account just gets a short "you got access" notice;
 *   - a new parent address on a student's line → a parent account linked to that
 *     student (or the existing parent gets the child added), with its own email.
 * The outcome is written to `lastInvite`, so the teacher sees who got what.
 * Removing a student revokes the group's access (computed per request); parent
 * links stay until removed on the parent's account.
 *
 * Runs AFTER the save: collection beforeChange hooks run before field validation,
 * so inviting there would email students even when the save is rejected.
 */
const inviteNewMembers: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  const now = parseMembers(doc.emails).members;
  const before = operation === "update" ? parseMembers(previousDoc?.emails).members : [];
  const hadStudent = new Set(before.map((m) => m.student));
  const hadPair = new Set(before.flatMap((m) => m.parents.map((p) => `${m.student}|${p}`)));
  const newStudents = now.filter((m) => !hadStudent.has(m.student));
  const newPairs = now.flatMap((m) => m.parents.filter((p) => !hadPair.has(`${m.student}|${p}`)).map((parent) => ({ student: m.student, parent })));
  if (newStudents.length === 0 && newPairs.length === 0) return doc;

  const groupName = String(doc.name ?? "");
  const created: string[] = [];
  const notified: string[] = [];
  const parents: string[] = [];
  const failed: string[] = [];

  for (const { student: email } of newStudents) {
    try {
      const existing = await req.payload.find({
        collection: "users",
        where: { email: { equals: email } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
        req,
      });
      if (existing.docs[0]) {
        const mail = accessGrantedEmail({ groupName });
        await req.payload.sendEmail({ to: email, ...mail });
        notified.push(email);
      } else {
        // The account gets a random password that is never shown; the student sets their own via the link.
        await req.payload.create({
          collection: "users",
          data: { email, password: generatePassword(), role: "student", plan: "free", mustChangePassword: false },
          overrideAccess: true,
          req,
        });
        const token = await req.payload.forgotPassword({
          collection: "users",
          data: { email },
          disableEmail: true,
          expiration: INVITE_LINK_DAYS * 24 * 60 * 60 * 1000,
          req,
        });
        if (!token) throw new Error("Nem sikerült meghívó linket készíteni.");
        const mail = inviteEmail({ email, token, groupName });
        await req.payload.sendEmail({ to: email, ...mail });
        created.push(email);
      }
    } catch (err) {
      req.payload.logger.error({ err, email }, "Group invite failed");
      failed.push(`${email} (${err instanceof Error ? err.message : "ismeretlen hiba"})`);
    }
  }

  for (const { student, parent } of newPairs) {
    try {
      const child = (
        await req.payload.find({ collection: "users", where: { email: { equals: student } }, limit: 1, depth: 0, overrideAccess: true, req })
      ).docs[0];
      if (!child) throw new Error("a diák fiókja nem jött létre");
      const outcome = await inviteParent(req.payload, child, parent, req);
      if (outcome !== "already") parents.push(`${parent} → ${student}${outcome === "created" ? " (új fiók)" : ""}`);
    } catch (err) {
      req.payload.logger.error({ err, parent }, "Parent invite failed");
      failed.push(`${parent} (${err instanceof Error ? err.message : "ismeretlen hiba"})`);
    }
  }

  const stamp = new Date().toLocaleString("hu-HU", { timeZone: "Europe/Bucharest" });
  const lines = [`${stamp}`];
  if (created.length) lines.push(`Új fiók, jelszóbeállító link elküldve (${created.length}): ${created.join(", ")}`);
  if (notified.length) lines.push(`Meglévő fiók, értesítés elküldve (${notified.length}): ${notified.join(", ")}`);
  if (parents.length) lines.push(`Szülő értesítve (${parents.length}): ${parents.join(", ")}`);
  if (failed.length) lines.push(`HIBA (${failed.length}): ${failed.join("; ")}`);
  const lastInvite = lines.join("\n");
  // Direct DB write: stores the log without running this hook again.
  await req.payload.db.updateOne({ collection: "groups", id: doc.id, data: { lastInvite }, req });
  return { ...doc, lastInvite };
};

/** Csoportok: the teacher lists students' emails; they get access to everything or to the selected topics/tests. */
export const Groups: CollectionConfig = {
  slug: "groups",
  labels: { singular: "Csoport", plural: "Csoportok (diákok hozzáférése)" },
  admin: {
    useAsTitle: "name",
    group: "Diákok",
    defaultColumns: ["name", "scope", "memberCount", "updatedAt"],
    description:
      "A saját iskolai osztályaid: ingyen kapnak hozzáférést. Mentéskor minden diák (és ha megadtad, a szülője is) fiókot kap, és e-mailben egy linket a saját jelszavához (7 napig érvényes). Ha törölsz egy diákot a listából, elveszíti a csoport hozzáférését.",
  },
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isStaff },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data && typeof data.emails === "string") {
          const { members, invalid } = parseMembers(data.emails);
          // Keep invalid entries so validation can point at them; otherwise store a clean list.
          if (invalid.length === 0) {
            data.emails = formatMembers(members);
            data.memberCount = members.length;
          }
        }
        return data;
      },
    ],
    afterChange: [inviteNewMembers],
  },
  fields: [
    { name: "name", label: "Csoport neve", type: "text", required: true, admin: { description: "pl. 12. B – 2026" } },
    {
      name: "scope",
      label: "Mihez férnek hozzá?",
      type: "radio",
      required: true,
      defaultValue: "all",
      options: [
        { label: "Minden anyaghoz", value: "all" },
        { label: "Csak a kiválasztott témakörökhöz és próbatételekhez", value: "selected" },
      ],
    },
    {
      name: "topics",
      label: "Témakörök",
      type: "relationship",
      relationTo: "topics",
      hasMany: true,
      admin: {
        condition: (d) => d?.scope === "selected",
        description: "A témakör kvízei, gyakorló feladatai és megoldóvideói.",
      },
    },
    {
      name: "tests",
      label: "Próbatételek",
      type: "relationship",
      relationTo: "tests",
      hasMany: true,
      admin: { condition: (d) => d?.scope === "selected" },
    },
    {
      name: "emails",
      label: "Diákok (és szüleik) e-mail címei",
      type: "textarea",
      required: true,
      admin: {
        rows: 10,
        placeholder: "anna.kovacs@diak.ro, anya.kovacs@gmail.com\nbela@diak.ro\ncsilla@diak.ro, apa@yahoo.com",
        description:
          "Soronként egy diák. Ha a szülő is kövesse az eredményeit, írd a szülő címét a diákéval egy sorba, vesszővel elválasztva (több szülő is lehet). A szülő külön fiókot és e-mailt kap; ha több gyereke van, mindegyik az ő fiókjához kerül. A kis- és nagybetű nem számít.",
      },
      validate: (value: string | null | undefined) => {
        const { members, invalid } = parseMembers(value);
        if (invalid.length) return `Érvénytelen e-mail cím: ${invalid.join(", ")}`;
        if (members.length === 0) return "Adj meg legalább egy e-mail címet.";
        return true;
      },
    },
    {
      name: "validUntil",
      label: "Érvényes eddig",
      type: "date",
      admin: {
        position: "sidebar",
        date: { pickerAppearance: "dayOnly", displayFormat: "yyyy. MM. dd." },
        description: "A csoport hozzáférése ezen a napon még él. Üresen hagyva korlátlan.",
      },
    },
    { name: "memberCount", label: "Diákok száma", type: "number", admin: { readOnly: true, position: "sidebar" } },
    {
      name: "lastInvite",
      label: "Legutóbbi meghívás",
      type: "textarea",
      admin: { readOnly: true, position: "sidebar", description: "Kinek ment ki levél a legutóbbi mentéskor." },
    },
  ],
};
