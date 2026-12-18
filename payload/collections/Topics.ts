import type { CollectionConfig } from "payload";
import { isTopicCode, nextTopicCode, normalizeTopicCode, TOPIC_CODE_HINT, topicCodeValue } from "../../lib/content/topic-code";
import { isStaff } from "../access";
import { accessField } from "../fields/access";
import { deleteGuard, testItemsWith, usedBy } from "../hooks/delete-guard";
import { revalidateHooks } from "../hooks/revalidate";

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Témakörök. Created once by the admin; every uploaded quiz / practice set /
 * test item refers to a topic by its code ("1.5"), so all content with the
 * same code collects on that topic's page. The code is only an identifier:
 * which test items belong to a topic is set on each item (any number of items).
 */
export const Topics: CollectionConfig = {
  slug: "topics",
  labels: { singular: "Témakör", plural: "Témakörök" },
  admin: {
    useAsTitle: "label",
    defaultColumns: ["code", "title", "group", "access"],
    group: "Tartalom",
    description:
      "Az érettségi témakörei. Egy témakör tetszőleges számú feladathoz tartozhat: a próbatétel feladatánál, a kvíznél és a gyakorló feladatsornál választod ki, melyik témakörhöz tartozik.",
  },
  // By code as a number: 1.9, 2.0, 2.1 … 10.0 (text order would put 10.0 before 2.0).
  defaultSort: "sortKey",
  access: { read: () => true, create: isStaff, update: isStaff, delete: isStaff },
  hooks: {
    beforeValidate: [
      async ({ data, req, operation, originalDoc }) => {
        // No code given: the next free one (1.9 → 2.0). On edit, an emptied code keeps the old one.
        if (data && !String(data.code ?? "").trim()) {
          if (operation === "update" && originalDoc?.code) data.code = originalDoc.code;
          else {
            const all = await req.payload.find({ collection: "topics", pagination: false, depth: 0, overrideAccess: true, req });
            data.code = nextTopicCode(all.docs.map((t) => t.code ?? ""));
          }
        }
        // Derive the hidden helper fields from the code so they never disagree.
        if (data?.code) {
          const code = normalizeTopicCode(String(data.code));
          const [part, position] = code.split(".").map(Number);
          data.code = code;
          data.part = part;
          data.position = position;
          data.sortKey = topicCodeValue(code);
          data.label = `${code} – ${data.title ?? originalDoc?.title ?? ""}`.trim();
        }
        // URL-friendly id for the student site: "Számtani haladvány" -> "szamtani-haladvany".
        if (!data?.slug && data?.title) data.slug = slugify(String(data.title));
        return data;
      },
    ],
    beforeDelete: [
      deleteGuard("A témakör", "Állítsd át őket egy másik témakörre (csoportnál: vedd ki a témakört), utána törölheted.", [
        testItemsWith("próbatétel-feladat", "topic"),
        usedBy("kvíz", "quizzes", (id) => ({ topic: { equals: id } })),
        usedBy("gyakorló feladatsor", "practice-sets", (id) => ({ topic: { equals: id } })),
        usedBy("csoport", "groups", (id) => ({ topics: { equals: id } }), (d) => String(d.name ?? d.title ?? d.id)),
      ]),
    ],
    ...revalidateHooks,
  },
  fields: [
    {
      type: "row",
      fields: [
        {
          name: "code",
          label: "Kód",
          type: "text",
          unique: true,
          index: true,
          admin: {
            width: "30%",
            placeholder: "üresen: automatikus",
            description:
              "Rövid azonosító (pl. 1.5), a docx-ben ezzel hivatkozol rá. Üresen hagyva a rendszer adja a következőt.",
          },
          validate: (v: string | null | undefined) => isTopicCode(String(v ?? "")) || TOPIC_CODE_HINT,
        },
        { name: "title", label: "Név", type: "text", required: true, admin: { width: "70%", description: "Ezt látja a diák a menüben és a témakör oldalán." } },
      ],
    },
    {
      name: "group",
      label: "Csoport (nagy kategória)",
      type: "relationship",
      relationTo: "topic-groups",
      index: true,
      admin: {
        description:
          "Melyik nagy kategóriába tartozik (pl. „Mátrixok és determinánsok”) – ez dönti el, melyik részben (I., II., III.) és hol látja a diák. Új csoportot a Témakör-csoportok menüpontban veszel fel.",
      },
    },
    {
      name: "order",
      label: "Sorrend a csoporton belül",
      type: "number",
      admin: { description: "Kisebb szám van előrébb (a diák 1-től számozva látja). Üresen hagyva a kód szerinti sorrend." },
    },
    accessField,
    {
      name: "video",
      label: "A témakör magyarázó videója (.mp4, nem kötelező)",
      type: "upload",
      relationTo: "media",
      filterOptions: { mimeType: { contains: "video" } },
      admin: {
        description:
          "Egy videó a témakörről (pl. elmélet, képletek, egy kidolgozott példa) – a témakör oldalán jelenik meg. A próbatétel-feladatok saját megoldóvideóját a feladatnál (vagy a Videók oldalon) adhatod meg; azt a diák a kiértékelésnél látja.",
      },
    },
    {
      name: "slug",
      label: "Webcím",
      type: "text",
      unique: true,
      index: true,
      admin: { position: "sidebar", description: "A témakör címe a weboldalon (/temakorok/…). Üresen hagyva a névből készül." },
    },
    { name: "sortKey", type: "number", index: true, admin: { hidden: true } },
    { name: "part", type: "number", admin: { hidden: true } },
    { name: "position", type: "number", admin: { hidden: true } },
    { name: "label", type: "text", admin: { hidden: true } },
    {
      name: "quizzes",
      label: "Kvízek ebben a témakörben",
      type: "join",
      collection: "quizzes",
      on: "topic",
      admin: {
        defaultColumns: ["title", "access"],
        description: "A témakör ellenőrző kvízei. Újat a Feltöltés → Kvíz menüpontban tölthetsz fel.",
      },
    },
    {
      name: "practiceSets",
      label: "Gyakorló feladatsorok ebben a témakörben",
      type: "join",
      collection: "practice-sets",
      on: "topic",
      admin: {
        defaultColumns: ["title", "access"],
        description: "A témakör gyakorló feladatsorai. Újat a Feltöltés → Gyakorló feladatsor menüpontban tölthetsz fel.",
      },
    },
  ],
};
