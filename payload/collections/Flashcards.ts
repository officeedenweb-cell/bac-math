import type { CollectionBeforeValidateHook, CollectionConfig } from "payload";
import { isStaff, staffOnlyContent } from "../access";
import { helpPanel } from "../fields/help";
import { mathField } from "../fields/math";
import { revalidateHooks } from "../hooks/revalidate";
import { slugify } from "./Topics";

/** The URL name comes from the title (kept when the title changes later, so links stay valid). */
const ensureSlug: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  if (data && !data.slug && !originalDoc?.slug && data.title) data.slug = slugify(String(data.title));
  return data;
};

/**
 * Képletkártyák: decks of flashcards (front: what to recall, back: the formula).
 * Students flip them and say "Tudtam" / "Még gyakorlom"; what they do not know comes back sooner.
 */
export const FlashcardDecks: CollectionConfig = {
  slug: "flashcard-decks",
  labels: { singular: "Képletkártya-pakli", plural: "Képletkártyák" },
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "category", "status", "access", "updatedAt"],
    group: "Tartalom",
    description: "Képletkártya-paklik. A diák a kártya elejét látja, megfordítja, és jelzi, hogy tudta-e. Amit nem tudott, azt hamarabb visszakapja.",
  },
  defaultSort: "order",
  access: staffOnlyContent,
  hooks: {
    ...revalidateHooks,
    beforeValidate: [ensureSlug],
    // The students' progress on a deleted deck goes with it (progress.deck is required).
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: "flashcard-progress", where: { deck: { equals: id } }, overrideAccess: true, req });
      },
    ],
  },
  fields: [
    helpPanel("help", [
      "Kártya eleje: amire a diáknak emlékeznie kell (pl. „A másodfokú egyenlet megoldóképlete”). Hátulja: a képlet. A megjegyzés (feltételek) a hátoldalon, a képlet alatt jelenik meg.",
      "Képletet $…$ jelek közé írj, mint a többi feladatnál – alatta azonnal látod, hogyan fog kinézni.",
      "Állapot: a „Vázlat” paklit a diákok nem látják (te a weboldalon „Vázlat” jelöléssel látod). Ha átnézted, állítsd „Közzétéve” állapotra.",
      "A kártyák sorrendje nem számít: a diák a még nem tudott kártyákat kapja előbb.",
    ]),
    { name: "title", label: "Pakli neve", type: "text", required: true, admin: { description: "Pl. „Logaritmusok”. Ezt látja a diák." } },
    { name: "description", label: "Rövid leírás (nem kötelező)", type: "textarea", admin: { rows: 2 } },
    {
      name: "cards",
      label: "Kártyák",
      labels: { singular: "Kártya", plural: "Kártyák" },
      type: "array",
      minRows: 1,
      admin: { initCollapsed: true, components: { RowLabel: "/payload/components/RowLabels#FlashcardLabel" } },
      fields: [
        mathField("front", "Kártya eleje (kérdés)", { required: true, rows: 2, description: false }),
        mathField("back", "Kártya hátulja (képlet)", { required: true, rows: 2, description: false }),
        mathField("note", "Megjegyzés / feltétel (nem kötelező)", { rows: 1, description: false }),
      ],
    },
    {
      name: "status",
      label: "Állapot",
      type: "select",
      required: true,
      defaultValue: "draft",
      options: [
        { label: "Vázlat (a diákok nem látják)", value: "draft" },
        { label: "Közzétéve", value: "published" },
      ],
      admin: { position: "sidebar" },
    },
    {
      name: "category",
      label: "Kategória",
      type: "relationship",
      relationTo: "formula-categories",
      admin: { position: "sidebar", description: "A Képletkártyák oldalon ezek szerint csoportosítjuk a paklikat (ugyanazok, mint a képletgyűjteményeknél)." },
    },
    { name: "order", label: "Sorrend", type: "number", admin: { position: "sidebar", description: "Kisebb szám előrébb kerül." } },
    {
      name: "access",
      label: "Hozzáférés",
      type: "select",
      required: true,
      defaultValue: "premium",
      options: [
        { label: "Ingyenes (mindenki)", value: "free" },
        { label: "Teljes csomag", value: "premium" },
      ],
      admin: { position: "sidebar", description: "A képletkártyák a Teljes csomag részei; egy-egy paklit ingyenessé tehetsz kedvcsinálónak." },
    },
    { name: "slug", label: "Webcím", type: "text", unique: true, index: true, admin: { position: "sidebar", readOnly: true } },
  ],
};

/**
 * A student's progress in one deck: per card its box (1–5) and the day it is due again.
 * Written only by the /api/flashcards endpoints; staff may look at it.
 */
export const FlashcardProgress: CollectionConfig = {
  slug: "flashcard-progress",
  labels: { singular: "Képletkártya-haladás", plural: "Képletkártya-haladás" },
  admin: { hidden: true },
  access: { read: isStaff, create: () => false, update: () => false, delete: isStaff },
  indexes: [{ fields: ["user", "deck"], unique: true }],
  fields: [
    { name: "user", type: "relationship", relationTo: "users", required: true, index: true },
    { name: "deck", type: "relationship", relationTo: "flashcard-decks", required: true },
    { name: "cards", type: "json", required: true, defaultValue: {} },
  ],
};
