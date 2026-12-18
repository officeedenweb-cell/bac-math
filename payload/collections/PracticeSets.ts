import type { CollectionConfig } from "payload";
import { staffOnlyContent } from "../access";
import { accessField, topicField } from "../fields/access";
import { helpPanel } from "../fields/help";
import { mathField } from "../fields/math";
import { deleteGuard, upcomingWeeklyPractice } from "../hooks/delete-guard";
import { revalidateHooks } from "../hooks/revalidate";

/** Gyakorló feladatsorok: a list of exercises; the result ("Eredmény") and the derivation ("Levezetés") are shown to students on click. */
export const PracticeSets: CollectionConfig = {
  slug: "practice-sets",
  labels: { singular: "Gyakorló feladatsor", plural: "Gyakorló feladatsorok" },
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "topic", "access", "updatedAt"],
    group: "Tartalom",
    description: "Gyakorló feladatok listája, témakörönként.",
  },
  access: staffOnlyContent,
  hooks: {
    ...revalidateHooks,
    beforeDelete: [
      deleteGuard("A gyakorló feladatsor", "A Heti gyakorlónál válassz másik feladatsort ezekre a hetekre, utána törölheted.", [upcomingWeeklyPractice]),
    ],
  },
  fields: [
    helpPanel("help", [
      "A feladatsor a témakör oldalán, a „Gyakorló feladatok” részben jelenik meg. A diák a füzetében oldja meg, majd a „Megoldás megmutatása” gombbal ellenőrzi.",
      "Válasz = a végeredmény, Megoldás = a levezetés. Mindkettő elhagyható; ha mindkettő üres, a diák azt látja, hogy ehhez a feladathoz még nincs feltöltött megoldás.",
      "A feladatok sorrendje a diáknak minden látogatáskor keveredik.",
      "Képlet / bevezető: a feladatok fölött jelenik meg (pl. a témakör fő képlete).",
    ]),
    { name: "title", label: "Cím", type: "text", required: true, admin: { description: "Ezt látja a diák a feladatsor fölött." } },
    topicField,
    accessField,
    // No longer used (the weekly practice picks from every set). Kept hidden only so the
    // deployed older version, which still reads this column, keeps working until the next deploy.
    // After that deploy: delete this field and drop the column (practice_sets.weekly).
    { name: "weekly", type: "checkbox", defaultValue: false, index: true, admin: { hidden: true } },
    mathField("intro", "Képlet / bevezető (nem kötelező)", { rows: 2, description: false }),
    {
      name: "items",
      label: "Feladatok",
      labels: { singular: "Feladat", plural: "Feladatok" },
      type: "array",
      minRows: 1,
      admin: { initCollapsed: true, components: { RowLabel: "/payload/components/RowLabels#PracticeItemLabel" } },
      fields: [
        mathField("prompt", "Feladat", { required: true, rows: 2, description: false }),
        mathField("hint", "Megjegyzés a diáknak (nem kötelező)", { rows: 1, description: "Ha szeretnél valamit üzenni a diáknak ennél a feladatnál (pl. „Figyelj az értelmezési tartományra!”). A feladat alatt jelenik meg." }),
        {
          type: "row",
          fields: [
            mathField("answer", "Eredmény (nem kötelező)", { rows: 1, width: "35%", compact: true, description: false }),
            mathField("solution", "Levezetés (nem kötelező)", { rows: 3, width: "65%", description: false }),
          ],
        },
      ],
    },
  ],
};
