import type { RelationshipField, SelectField } from "payload";

/** Who can see a piece of content (free plan vs. full access). */
export const accessField: SelectField = {
  name: "access",
  label: "Hozzáférés",
  type: "select",
  required: true,
  defaultValue: "free",
  options: [
    { label: "Ingyenes (mindenki)", value: "free" },
    { label: "Teljes csomag", value: "premium" },
  ],
  admin: { position: "sidebar", description: "Az ingyenes fiókkal rendelkező diákok csak az „Ingyenes” tartalmat látják." },
};

export const topicField: RelationshipField = {
  name: "topic",
  label: "Témakör",
  type: "relationship",
  relationTo: "topics",
  required: true,
  index: true,
  admin: {
    position: "sidebar",
    description: "Melyik témakör oldalán jelenjen meg.",
  },
};
