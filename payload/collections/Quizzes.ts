import type { CollectionConfig } from "payload";
import { staffOnlyContent } from "../access";
import { accessField, topicField } from "../fields/access";
import { helpPanel } from "../fields/help";
import { mathField } from "../fields/math";
import { revalidateHooks } from "../hooks/revalidate";

/** Kvízek: multiple choice, 1 correct + 3 wrong answers (shuffled for the student). */
export const Quizzes: CollectionConfig = {
  slug: "quizzes",
  labels: { singular: "Kvíz", plural: "Kvízek" },
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "topic", "access", "updatedAt"],
    group: "Tartalom",
    description: "Feleletválasztós ellenőrző kvízek, témakörönként.",
  },
  access: staffOnlyContent,
  hooks: revalidateHooks,
  fields: [
    helpPanel("help", [
      "A kvíz a témakör oldalán jelenik meg („Ellenőrizd magad!”). Egy témakörnek több kvíze is lehet – mindegyik a saját címével.",
      "A diák kérdésenként 4 lehetőséget lát: a helyes választ és a 3 rossz választ, minden indításkor más sorrendben. Az eredményt a végén kapja meg.",
      "Megoldás (nem kötelező): a kiértékelésnél a diák kattintásra megnézheti.",
      "Kérdést a lista alján adhatsz hozzá; a kérdésekre kattintva nyílnak ki szerkesztésre, a ⋮⋮ fogóval átrendezhetők.",
    ]),
    { name: "title", label: "Cím", type: "text", required: true, admin: { description: "Ezt látja a diák a kvíz tetején." } },
    topicField,
    accessField,
    {
      name: "questions",
      label: "Kérdések",
      labels: { singular: "Kérdés", plural: "Kérdések" },
      type: "array",
      minRows: 1,
      admin: { initCollapsed: true, components: { RowLabel: "/payload/components/RowLabels#QuizQuestionLabel" } },
      fields: [
        mathField("prompt", "Feladat", { required: true, rows: 2, description: false }),
        mathField("hint", "Megjegyzés a diáknak (nem kötelező)", { rows: 1, description: "Ha szeretnél valamit üzenni a diáknak ennél a feladatnál (pl. „Figyelj az értelmezési tartományra!”). A feladat alatt jelenik meg." }),
        mathField("correct", "Helyes válasz", { required: true, rows: 1, description: false }),
        {
          type: "row",
          fields: [1, 2, 3].map((n) =>
            mathField(`wrong${n}`, `Rossz válasz ${n}`, { required: true, rows: 1, width: "33%", description: false, compact: true }),
          ),
        },
        mathField("solution", "Megoldás (nem kötelező)", { rows: 2, description: false }),
      ],
    },
  ],
};
