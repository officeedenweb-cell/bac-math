import type { UIField } from "payload";

/** A collapsible "ⓘ Hogyan működik?" box (see payload/components/HelpPanel). */
export function helpPanel(name: string, help: string[], title?: string): UIField {
  return {
    name,
    type: "ui",
    admin: { components: { Field: "/payload/components/HelpPanel#HelpPanel" }, custom: { help, title } },
  };
}
