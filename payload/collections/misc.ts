import { checkMediaBasics, problemText } from "../../lib/media-rules";
import type { CollectionConfig } from "payload";
import { APIError, ValidationError, type CollectionBeforeChangeHook, type Endpoint } from "payload";
import { resolveViewer } from "../../lib/access/viewer";
import { passwordResetEmail } from "../../lib/email/templates";
import type { User } from "../../payload-types";
import { isAdmin, isAdminField, isStaff, isStaffUser } from "../access";
import { accessField } from "../fields/access";
import { deleteGuard, testItemsWith, usedBy } from "../hooks/delete-guard";
import { revalidateHooks } from "../hooks/revalidate";

/**
 * Médiatár: solution videos (.mp4) and PDFs.
 *
 * Files are uploaded on a local machine into public/media, committed to Git and
 * deployed with the site: Vercel serves them as static files from its CDN at
 * /media/<file> (fast, seekable video). The database (Supabase) only stores the
 * file's data. On the deployed site the disk is read-only, so uploading there is
 * refused with an explanation. (With the S3_* variables set, files go to
 * Supabase Storage instead – see payload.config.ts.)
 */
const LOCAL_MEDIA = !process.env.S3_BUCKET;

/** The same rules as in the admin's file check, in case a file gets past it (e.g. through the API). */
const checkUploadedFile: CollectionBeforeChangeHook = ({ data }) => {
  if (data?.filename && data?.mimeType && typeof data.filesize === "number") {
    const problem = checkMediaBasics({ name: String(data.filename), type: String(data.mimeType), size: data.filesize });
    if (problem) throw new APIError(problemText(problem), 400, undefined, true);
  }
  return data;
};

const refuseUploadOnServer: CollectionBeforeChangeHook = ({ req, data }) => {
  if (LOCAL_MEDIA && process.env.VERCEL && req.file) {
    throw new APIError(
      "Az élő oldalon nem lehet fájlt feltölteni. Töltsd fel a saját gépeden futó admin felületen, majd töltsd fel a változást Gitre (a Vercel automatikusan kiteszi).",
      400,
      undefined,
      true,
    );
  }
  return data;
};

export const Media: CollectionConfig = {
  slug: "media",
  labels: { singular: "Fájl", plural: "Médiatár" },
  admin: {
    useAsTitle: "title",
    group: "Haladó",
    defaultColumns: ["title", "filename", "mimeType", "filesize"],
    description: LOCAL_MEDIA
      ? "A fájlok a projekt public/media mappájába kerülnek. Feltöltés után a változást töltsd fel Gitre, így kerülnek ki az élő oldalra."
      : undefined,
  },
  access: { read: () => true, create: isStaff, update: isStaff, delete: isStaff },
  upload: {
    staticDir: "public/media",
    // .mov / .m4v may be chosen: an H.264 one is renamed to .mp4 by the file check before upload.
    mimeTypes: ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v", "application/pdf", "image/*"],
  },
  hooks: {
    beforeChange: [refuseUploadOnServer, checkUploadedFile],
    beforeDelete: [
      deleteGuard("A fájl", "Vedd ki (vagy cseréld másikra) ezeknél, utána törölheted.", [
        usedBy("témakör videójaként", "topics", (id) => ({ video: { equals: id } }), (d) => String(d.label ?? d.title)),
        testItemsWith("próbatétel-feladat megoldóvideójaként", "video"),
        usedBy("segédanyagban", "resources", (id) => ({
          or: ["file", "subjectHu", "subjectRo", "baremRo", "baremHu"].map((f) => ({ [f]: { equals: id } })),
        })),
      ]),
    ],
    // Point to the static copy (/media/<file>) instead of Payload's file route,
    // so the deployed site serves it from the CDN.
    afterRead: [
      ({ doc }) => (LOCAL_MEDIA && doc?.filename ? { ...doc, url: `/media/${encodeURIComponent(doc.filename)}` } : doc),
    ],
  },
  fields: [
    { name: "title", label: "Megnevezés", type: "text", required: true },
    // Checks the chosen file at once (type, size, video codec) and explains what to do.
    { name: "fileCheck", type: "ui", admin: { components: { Field: "/payload/components/MediaFileCheck#MediaFileCheck" } } },
  ],
};

const pdfOnly = { mimeType: { equals: "application/pdf" } };
const isExam = (d: { kind?: string } | undefined) => d?.kind === "past-exam";
const isFormulas = (d: { kind?: string } | undefined) => d?.kind === "formulas";

/**
 * Segédanyagok: formula collections (one PDF each) and official past exam papers –
 * the paper in Hungarian and Romanian and the marking scheme (barem), each a PDF.
 */
export const Resources: CollectionConfig = {
  slug: "resources",
  labels: { singular: "Segédanyag", plural: "Segédanyagok" },
  admin: {
    useAsTitle: "title",
    group: "Tartalom",
    defaultColumns: ["title", "kind", "year", "examProfile", "access"],
    description:
      "Képletgyűjtemények (egy PDF) és korábbi hivatalos érettségi tételek (a feladatlap magyarul és románul, a barem románul és – ha van – magyarul). A diák a Segédanyagok oldalon tölti le őket.",
  },
  defaultSort: "order",
  access: { read: () => true, create: isStaff, update: isStaff, delete: isStaff },
  hooks: revalidateHooks,
  fields: [
    { name: "title", label: "Cím", type: "text", required: true, admin: { description: "Ezt látja a diák, pl. „Számtani haladvány” vagy „2026, nyári vizsgaszak – 3. változat”." } },
    {
      type: "row",
      fields: [
        {
          name: "kind",
          label: "Típus",
          type: "select",
          required: true,
          options: [
            { label: "Képletgyűjtemény", value: "formulas" },
            { label: "Korábbi érettségi tétel", value: "past-exam" },
          ],
          admin: { width: "34%" },
        },
        { name: "order", label: "Sorrend", type: "number", admin: { width: "16%", description: "Kisebb szám van előrébb." } },
        {
          name: "formulaCategory",
          label: "Kategória",
          type: "relationship",
          relationTo: "formula-categories",
          admin: { width: "50%", condition: isFormulas, description: "Új kategóriát a + gombbal vehetsz fel." },
        },
        {
          name: "examProfile",
          label: "Profil",
          type: "relationship",
          relationTo: "exam-profiles",
          admin: { width: "50%", condition: isExam, description: "Új profilt a + gombbal vehetsz fel." },
        },
      ],
    },
    {
      type: "row",
      admin: { condition: isExam },
      fields: [
        { name: "year", label: "Év", type: "number", admin: { width: "20%" } },
        {
          name: "examSession",
          label: "Vizsgaszak",
          type: "relationship",
          relationTo: "exam-sessions",
          admin: { width: "50%", description: "Új vizsgaszakot a + gombbal vehetsz fel." },
        },
        { name: "variant", label: "Változat", type: "text", admin: { width: "30%", placeholder: "pl. 3", description: "Szabadon beírható." } },
      ],
    },
    { name: "file", label: "PDF", type: "upload", relationTo: "media", filterOptions: pdfOnly, admin: { condition: isFormulas } },
    {
      type: "row",
      admin: { condition: isExam },
      fields: [
        { name: "subjectHu", label: "Feladatlap – magyar (PDF)", type: "upload", relationTo: "media", filterOptions: pdfOnly, admin: { width: "50%" } },
        { name: "subjectRo", label: "Feladatlap – román (PDF)", type: "upload", relationTo: "media", filterOptions: pdfOnly, admin: { width: "50%" } },
      ],
    },
    {
      type: "row",
      admin: { condition: isExam },
      fields: [
        { name: "baremRo", label: "Barem – román (PDF)", type: "upload", relationTo: "media", filterOptions: pdfOnly, admin: { width: "50%" } },
        { name: "baremHu", label: "Barem – magyar (PDF, ha van)", type: "upload", relationTo: "media", filterOptions: pdfOnly, admin: { width: "50%" } },
      ],
    },
    accessField,
  ],
};

/**
 * "Must change password" can only be cleared by changing the password; only staff
 * may set it explicitly (accounts created from a group start with it on).
 */
const passwordChangeFlag: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
  // The very first account (Payload's "create first user" screen) becomes the admin.
  if (operation === "create" && (await req.payload.count({ collection: "users", overrideAccess: true, req })).totalDocs === 0) {
    data.role = "admin";
    data.mustChangePassword = false;
    return data;
  }
  if (isStaffUser(req.user)) return data;
  if (operation === "create") data.mustChangePassword = false; // self-registration: they chose the password
  else data.mustChangePassword = data.password ? false : !!originalDoc?.mustChangePassword;
  return data;
};

/**
 * POST /api/users/accept-terms → the logged-in user accepts the terms and the
 * privacy notice (invited accounts do it when they set their password). Only the
 * first acceptance is stored.
 */
const acceptTermsEndpoint: Endpoint = {
  path: "/accept-terms",
  method: "post",
  handler: async (req) => {
    if (!req.user || req.user.collection !== "users") return Response.json({ error: "Nem vagy bejelentkezve." }, { status: 401 });
    const user = req.user as User;
    if (!user.termsAcceptedAt) {
      await req.payload.update({ collection: "users", id: user.id, data: { termsAcceptedAt: new Date().toISOString() }, overrideAccess: true, req });
    }
    return Response.json({ ok: true });
  },
};

/** GET /api/users/access → who is logged in and what they may open (used by the website header/account page). */
const accessEndpoint: Endpoint = {
  path: "/access",
  method: "get",
  handler: async (req) => {
    if (!req.user || req.user.collection !== "users") return Response.json({ viewer: null });
    return Response.json({ viewer: await resolveViewer(req.payload, req.user as User) });
  },
};

/**
 * Felhasználók. Roles: Admin (the teacher – admin panel and everything), Diák, Szülő
 * (follows the linked children's results). Access to premium content: a valid full
 * plan (other schools; later a subscription) or a valid group (the teacher's classes).
 */
export const Users: CollectionConfig = {
  slug: "users",
  labels: { singular: "Felhasználó", plural: "Felhasználók" },
  auth: {
    tokenExpiration: 60 * 60 * 24 * 30, // stay logged in for 30 days
    // "Elfelejtett jelszó": our own Hungarian email, linking to the website (not the admin panel).
    // No collection-level `expiration` on purpose: Payload lets it override the per-call value,
    // which would cut invite links (7 days) down to 1 hour. The default for "forgot password" is 1 hour (RESET_LINK_HOURS).
    forgotPassword: {
      generateEmailSubject: () => passwordResetEmail({ token: "" }).subject,
      generateEmailHTML: (args) => passwordResetEmail({ token: args?.token ?? "" }).html,
    },
  },
  admin: { useAsTitle: "email", group: "Diákok", defaultColumns: ["email", "name", "role", "plan", "planValidUntil"] },
  endpoints: [accessEndpoint, acceptTermsEndpoint],
  hooks: {
    beforeChange: [passwordChangeFlag],
    // A deleted account takes its saved results with it (no orphaned personal data).
    // Before the delete: results.user is required, so they cannot outlive the user row.
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: "results", where: { user: { equals: id } }, overrideAccess: true, req });
        await req.payload.delete({ collection: "flashcard-progress", where: { user: { equals: id } }, overrideAccess: true, req });
      },
    ],
    // Setting a password through a reset/invite link also satisfies "must change password".
    // Payload's reset-password operation is the only caller of this hook WITHOUT `originalDoc`
    // (normal updates always pass it, and also pass the full record incl. hash/salt, so those
    // fields alone cannot tell a reset apart – checked by scripts/test-access.ts).
    beforeValidate: [
      ({ data, operation, originalDoc }) => {
        if (operation === "update" && !originalDoc && data?.hash && data?.salt) data.mustChangePassword = false;
        return data;
      },
      // Public registration on the website (REST, nobody logged in) only with the terms accepted;
      // the stored time is the server's. Accounts created by the server (group invites, scripts) are exempt.
      ({ data, operation, req }) => {
        if (operation !== "create" || req.user || !data || req.payloadAPI === "local") return data;
        if (!data.termsAcceptedAt) {
          throw new ValidationError({
            collection: "users",
            errors: [{ path: "termsAcceptedAt", message: "A regisztrációhoz el kell fogadnod a Felhasználási feltételeket és az Adatvédelmi tájékoztatót." }],
          });
        }
        data.termsAcceptedAt = new Date().toISOString();
        return data;
      },
    ],
  },
  access: {
    // Only staff may open the admin panel.
    admin: ({ req: { user } }) => isStaffUser(user),
    // Public registration (role/plan are admin-only fields, so they stay "student"/"free").
    create: () => true,
    read: ({ req: { user } }) => (isStaffUser(user) ? true : user ? { id: { equals: user.id } } : false),
    update: ({ req: { user } }) => (isStaffUser(user) ? true : user ? { id: { equals: user.id } } : false),
    delete: isAdmin,
  },
  fields: [
    { name: "name", label: "Név", type: "text" },
    {
      name: "role",
      label: "Szerepkör",
      type: "select",
      required: true,
      defaultValue: "student",
      saveToJWT: true,
      access: { create: isAdminField, update: isAdminField },
      options: [
        { label: "Admin (tanár)", value: "admin" },
        { label: "Diák", value: "student" },
        { label: "Szülő", value: "parent" },
      ],
    },
    {
      name: "weeklyReminder",
      label: "Heti gyakorló emlékeztető e-mailben",
      type: "checkbox",
      defaultValue: true,
      access: { update: isAdminField },
      admin: {
        condition: (data) => data?.role === "admin",
        description: "Vasárnap e-mail, ha a jövő hétre még nincs kiválasztva heti gyakorló.",
      },
    },
    {
      name: "children",
      label: "Gyerekei",
      type: "relationship",
      relationTo: "users",
      hasMany: true,
      filterOptions: { role: { equals: "student" } },
      access: { update: isAdminField },
      admin: {
        condition: (data) => data?.role === "parent",
        description: "A diákok, akiknek az eredményeit ez a szülő látja. A csoportokban a diák címe után írt szülői cím automatikusan ide kerül.",
      },
    },
    {
      name: "parents",
      label: "Szülei",
      type: "join",
      collection: "users",
      on: "children",
      admin: {
        condition: (data) => data?.role === "student",
        defaultColumns: ["email"],
        description: "A szülői fiókok, amelyek ennek a diáknak az eredményeit látják.",
      },
    },
    {
      name: "plan",
      label: "Csomag",
      type: "select",
      required: true,
      defaultValue: "free",
      access: { create: isAdminField, update: isAdminField },
      options: [
        { label: "Ingyenes", value: "free" },
        { label: "Teljes", value: "full" },
      ],
      admin: {
        description:
          "Teljes csomag: más iskolák diákjainak (fizetős). A saját iskolai osztályaid a Csoportok menüben kapnak hozzáférést, ettől függetlenül.",
      },
    },
    {
      type: "row",
      admin: { condition: (data) => data?.plan === "full" },
      fields: [
        {
          name: "planValidUntil",
          label: "Érvényes eddig",
          type: "date",
          access: { create: isAdminField, update: isAdminField },
          admin: {
            width: "50%",
            date: { pickerAppearance: "dayOnly", displayFormat: "yyyy. MM. dd." },
            description: "Ezen a napon még él. Üresen hagyva korlátlan. Lejárat után a diák az ingyenes anyagokat látja, az eredményei megmaradnak.",
          },
        },
        {
          name: "planSource",
          label: "Hogyan kapta",
          type: "select",
          defaultValue: "manual",
          access: { create: isAdminField, update: isAdminField },
          options: [
            { label: "Kézzel beállítva", value: "manual" },
            { label: "Előfizetés (online fizetés)", value: "subscription" },
          ],
          admin: { width: "50%", description: "Az online előfizetés (később) magától tolja ki a dátumot minden sikeres fizetésnél." },
        },
      ],
    },
    {
      name: "termsAcceptedAt",
      label: "Feltételek elfogadva",
      type: "date",
      access: { update: isAdminField },
      admin: {
        position: "sidebar",
        readOnly: true,
        date: { pickerAppearance: "dayAndTime" },
        description: "Mikor fogadta el a Felhasználási feltételeket és az Adatvédelmi tájékoztatót.",
      },
    },
    {
      name: "mustChangePassword",
      label: "Jelszócsere szükséges",
      type: "checkbox",
      defaultValue: false,
      admin: { position: "sidebar", description: "Bekapcsolva a felhasználónak a következő belépéskor új jelszót kell választania." },
    },
  ],
};
