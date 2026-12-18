import type { CollectionConfig } from "payload";
import { isStaff } from "../access";
import type { Where } from "payload";
import { deleteGuard, usedBy } from "../hooks/delete-guard";
import { revalidateHooks } from "../hooks/revalidate";

/**
 * The editable lists behind the Segédanyagok dropdowns (formula categories, exam
 * sessions, profiles). New items can be added right from the dropdown with "+",
 * or here, where they can also be renamed and reordered.
 */
/** Where each list is used: resources (and flashcard decks for formula categories). */
const USAGE: Record<string, { field: string; decks?: boolean }> = {
  "formula-categories": { field: "formulaCategory", decks: true },
  "exam-sessions": { field: "examSession" },
  "exam-profiles": { field: "examProfile" },
};

function list(slug: string, singular: string, plural: string, description: string): CollectionConfig {
  const use = USAGE[slug];
  const by = (field: string) => (id: number | string): Where => ({ [field]: { equals: id } });
  return {
    slug,
    labels: { singular, plural },
    admin: { useAsTitle: "title", defaultColumns: ["title", "order"], group: "Segédanyag-listák", description },
    defaultSort: "order",
    access: { read: () => true, create: isStaff, update: isStaff, delete: isStaff },
    hooks: {
      ...revalidateHooks,
      beforeDelete: [
        deleteGuard(`A ${singular.toLowerCase()}`, "Válassz nekik másikat, utána törölheted.", [
          usedBy("segédanyag", "resources", by(use.field)),
          ...(use.decks ? [usedBy("képletkártya-pakli", "flashcard-decks", by("category"))] : []),
        ]),
      ],
    },
    fields: [
      {
        type: "row",
        fields: [
          { name: "title", label: "Név", type: "text", required: true, admin: { width: "75%" } },
          { name: "order", label: "Sorrend", type: "number", defaultValue: 10, admin: { width: "25%", description: "Kisebb szám van előrébb." } },
        ],
      },
    ],
  };
}

export const FormulaCategories = list(
  "formula-categories",
  "Képlet-kategória",
  "Képlet-kategóriák",
  "A képletgyűjtemények csoportjai a Segédanyagok oldalon (pl. „9–10. osztály: algebra”).",
);
export const ExamSessions = list(
  "exam-sessions",
  "Vizsgaszak",
  "Vizsgaszakok",
  "Az érettségi tételek vizsgaszakai (pl. „Nyári vizsgaszak”, „Szimuláció”).",
);
export const ExamProfiles = list(
  "exam-profiles",
  "Profil",
  "Profilok",
  "Az érettségi tételek profiljai (pl. „Természettudományok”). A Segédanyagok oldalon ezek szerint csoportosítjuk a tételeket.",
);
