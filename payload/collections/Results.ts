import type { CollectionConfig } from "payload";
import { isAdmin, isStaff } from "../access";

/**
 * Hidden on the edit screen (the "Eredmény" box shows them in readable form), but still
 * stored, and still usable as list columns and filters.
 */
const inList = { readOnly: true, condition: () => false } as const;

/**
 * Eredmények: every finished test / quiz attempt of a logged-in student, item by
 * item. Written only by the site (POST /api/attempts/…, graded on the server);
 * nothing is overwritten, so progress over time can be shown later.
 *
 * The edit screen shows only what the teacher needs: the student, the score, the
 * time, and per task the task itself, the correct answer and the student's answer
 * (payload/components/ResultDetails).
 */
export const Results: CollectionConfig = {
  slug: "results",
  labels: { singular: "Eredmény", plural: "Eredmények" },
  admin: {
    useAsTitle: "title",
    group: "Diákok",
    defaultColumns: ["title", "user", "score", "total", "percent", "createdAt"],
    description: "A diákok kitöltései (próbatételek, kvízek, vegyes kvízek) – automatikusan mentjük, itt csak megtekinthetők.",
  },
  defaultSort: "-createdAt",
  access: {
    read: isStaff,
    create: () => false, // only through the grading endpoint
    update: () => false,
    delete: isAdmin,
  },
  fields: [
    { name: "title", label: "Mi", type: "text", admin: inList },
    { name: "user", label: "Diák", type: "relationship", relationTo: "users", required: true, index: true, admin: { readOnly: true } },
    {
      name: "details",
      type: "ui",
      admin: { components: { Field: "/payload/components/ResultDetails#ResultDetails" } },
    },
    {
      name: "kind",
      label: "Típus",
      type: "select",
      required: true,
      index: true,
      options: [
        { label: "Próbatétel", value: "test" },
        { label: "Kvíz", value: "quiz" },
        { label: "Vegyes kvíz", value: "mixed" },
      ],
      admin: inList,
    },
    { name: "test", label: "Próbatétel", type: "relationship", relationTo: "tests", index: true, admin: inList },
    {
      name: "mode",
      label: "Mód",
      type: "select",
      options: [
        { label: "Teljes tétel", value: "whole" },
        { label: "Egy rész", value: "part" },
      ],
      admin: inList,
    },
    { name: "quiz", label: "Kvíz", type: "relationship", relationTo: "quizzes", index: true, admin: inList },
    { name: "score", label: "Helyes", type: "number", required: true, admin: inList },
    { name: "total", label: "Összes", type: "number", required: true, admin: inList },
    { name: "percent", label: "%", type: "number", admin: inList },
    { name: "durationSec", label: "Idő (mp)", type: "number", admin: inList },
    { name: "startedAt", label: "Kezdés", type: "date", admin: inList },
    {
      name: "items",
      label: "Feladatonként",
      type: "array",
      admin: inList,
      fields: [
        /** Links the answer to the task on the site (e.g. "teszt-1-1-<row>"); used for statistics, not shown. */
        { name: "itemId", label: "Azonosító", type: "text" },
        { name: "part", label: "Rész", type: "number" },
        { name: "label", label: "Jelölés", type: "text" },
        { name: "topic", label: "Témakör", type: "relationship", relationTo: "topics", index: true },
        { name: "prompt", label: "Feladat", type: "textarea" },
        { name: "expected", label: "Helyes válasz", type: "textarea" },
        { name: "given", label: "A diák válasza", type: "textarea" },
        { name: "correct", label: "Helyes", type: "checkbox" },
        /** A proof ("Igazold, hogy…"): the student wrote a derivation and assessed it; the teacher may overrule. */
        { name: "proof", label: "Levezetés", type: "checkbox" },
        {
          name: "assessment",
          label: "Értékelés",
          type: "select",
          options: [
            { label: "A diák szerint sikerült", value: "self-ok" },
            { label: "A diák szerint nem sikerült", value: "self-bad" },
            { label: "A tanárnő elfogadta", value: "teacher-ok" },
            { label: "A tanárnő nem fogadta el", value: "teacher-bad" },
          ],
        },
      ],
    },
  ],
};
