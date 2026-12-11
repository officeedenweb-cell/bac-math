import { ValidationError, type CollectionBeforeValidateHook, type CollectionConfig } from "payload";
import { weekKeyOf, weekLabel, weekTitle } from "../../lib/weekly";
import { staffOnlyContent } from "../access";
import { helpPanel } from "../fields/help";
import { revalidateHooks } from "../hooks/revalidate";

/**
 * Whatever day the teacher picks, the entry belongs to that day's week (Monday–Sunday,
 * Romanian time): the week key and the title are derived here. Choosing the set by hand
 * makes it the teacher's choice (no longer "chosen by the system").
 */
const deriveWeek: CollectionBeforeValidateHook = async ({ data, req, operation, originalDoc }) => {
  if (!data) return data;
  const day = data.weekStart ?? originalDoc?.weekStart;
  if (day) {
    const key = weekKeyOf(new Date(day));
    // One entry per week: say so in words (the week key itself is a hidden field).
    const other = await req.payload.find({
      collection: "weekly-practice",
      where: { and: [{ week: { equals: key } }, ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : [])] },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req,
    });
    if (other.docs.length)
      throw new ValidationError({
        collection: "weekly-practice",
        errors: [
          {
            path: "weekStart",
            message: `Erre a hétre (${weekLabel(key)}) már van heti gyakorló. Nyisd meg azt a listából, és ott írd át a feladatsort.`,
          },
        ],
      });
    data.week = key;
    data.title = weekTitle(key);
    // Noon UTC on that Monday: the same calendar day in every time zone.
    data.weekStart = `${key}T12:00:00.000Z`;
  }
  // Saved from the admin panel by a person (not by the daily job): the teacher's own choice.
  if (req.user && (operation === "create" || data.practiceSet !== undefined)) data.auto = false;
  return data;
};

/** Heti gyakorló: one practice set per week, chosen by the teacher (or automatically). */
export const WeeklyPractice: CollectionConfig = {
  slug: "weekly-practice",
  labels: { singular: "Heti gyakorló", plural: "Heti gyakorló" },
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "practiceSet", "auto", "updatedAt"],
    group: "Tartalom",
    description:
      "Minden hétre egy gyakorló feladatsor, a diákok a kezdőlapon és a „Heti gyakorló” oldalon látják. Ha egy hétre nem választasz, hétfőn a rendszer véletlenszerűen választ egyet az összes gyakorló feladatsor közül.",
  },
  defaultSort: "-weekStart",
  access: staffOnlyContent,
  hooks: { ...revalidateHooks, beforeValidate: [deriveWeek] },
  fields: [
    helpPanel("help", [
      "Válaszd ki a hetet (bármelyik napja jó, a rendszer a hétfőtől vasárnapig tartó hétre teszi), és a feladatsort.",
      "Bármelyik gyakorló feladatsor választható. Ha nem választasz, a rendszer véletlenszerűen választ az összes közül – lehetőleg olyat, ami az utóbbi 8 hétben nem volt.",
      "Vasárnap e-mailben szólunk, ha a jövő hétre még nincs kiválasztva semmi. Ha hétfőig sem választasz, a rendszer választ – ezt itt a „A rendszer választotta” jelzés mutatja, és bármikor átírhatod.",
      "A heti gyakorló a Teljes csomag része: az ingyenes fiókkal rendelkező diákok csak a címét látják.",
    ]),
    {
      name: "weekStart",
      label: "Melyik hét",
      type: "date",
      required: true,
      admin: {
        date: { pickerAppearance: "dayOnly", displayFormat: "yyyy. MMMM d. (EEEE)" },
        description: "Bármelyik napja jó: a hétfőtől vasárnapig tartó hét lesz belőle.",
      },
    },
    {
      name: "practiceSet",
      label: "Gyakorló feladatsor",
      type: "relationship",
      relationTo: "practice-sets",
      required: true,
      admin: { description: "Bármelyik gyakorló feladatsor választható." },
    },
    {
      name: "note",
      label: "Üzenet a diákoknak (nem kötelező)",
      type: "textarea",
      admin: { rows: 2, description: "Pl. „Ezen a héten a logaritmusokat ismételjük – a 3. feladat nehezebb!” A feladatsor fölött jelenik meg." },
    },
    // Derived from weekStart (deriveWeek): the Monday as "YYYY-MM-DD"; one entry per week.
    { name: "week", type: "text", unique: true, index: true, admin: { hidden: true } },
    { name: "title", label: "Hét", type: "text", admin: { hidden: true } },
    {
      name: "auto",
      label: "A rendszer választotta",
      type: "checkbox",
      defaultValue: false,
      admin: {
        position: "sidebar",
        readOnly: true,
        description: "Erre a hétre nem volt kiválasztva semmi, ezért a rendszer választott. Ha átírod a feladatsort, ez a jelzés eltűnik.",
      },
    },
  ],
};
