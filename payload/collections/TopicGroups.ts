import type { CollectionConfig } from "payload";
import { isStaff } from "../access";
import { deleteGuard, usedBy } from "../hooks/delete-guard";
import { revalidateHooks } from "../hooks/revalidate";
import { slugify } from "./Topics";

/**
 * Témakör-csoportok: the big categories of the exam (e.g. "Mátrixok és determinánsok"),
 * each in one part (I, II, III). Topics are sorted into them; the student site shows
 * part → category → topics (numbered 1…n), and the menu lists the categories.
 */
export const TopicGroups: CollectionConfig = {
  slug: "topic-groups",
  labels: { singular: "Témakör-csoport", plural: "Témakör-csoportok" },
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "part", "order", "updatedAt"],
    group: "Tartalom",
    description:
      "A nagy kategóriák (pl. „Mátrixok és determinánsok”), részenként. A diák a menüben és a Témakörök oldalon ezek alatt látja a témaköröket. Hogy egy témakör melyik csoportba tartozik, a témakörnél választod ki.",
  },
  defaultSort: "order",
  access: { read: () => true, create: isStaff, update: isStaff, delete: isStaff },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data?.title && !data.slug) data.slug = slugify(String(data.title));
        return data;
      },
    ],
    beforeDelete: [
      deleteGuard("A témakör-csoport", "Tedd át ezeket a témaköröket egy másik csoportba, utána törölheted.", [
        usedBy("témakör", "topics", (id) => ({ group: { equals: id } })),
      ]),
    ],
    ...revalidateHooks,
  },
  fields: [
    {
      type: "row",
      fields: [
        { name: "title", label: "Név", type: "text", required: true, admin: { width: "50%", description: "Ezt látja a diák, pl. „Haladványok”." } },
        {
          name: "part",
          label: "Érettségi rész",
          type: "select",
          required: true,
          options: [
            { label: "I. rész", value: "1" },
            { label: "II. rész", value: "2" },
            { label: "III. rész", value: "3" },
          ],
          admin: { width: "25%" },
        },
        {
          name: "order",
          label: "Sorrend",
          type: "number",
          defaultValue: 10,
          admin: { width: "25%", description: "A részen belül kisebb szám van előrébb." },
        },
      ],
    },
    {
      name: "slug",
      label: "Webcím",
      type: "text",
      unique: true,
      index: true,
      admin: { position: "sidebar", description: "Üresen hagyva a névből készül." },
    },
    {
      name: "topics",
      label: "Témakörök ebben a csoportban",
      type: "join",
      collection: "topics",
      on: "group",
      defaultSort: "sortKey",
      admin: { defaultColumns: ["code", "title"], description: "Új témakört a témakör szerkesztésénél sorolhatsz ide." },
    },
  ],
};
