import type { TextareaField } from "payload";

const COMPONENT = "/payload/components/MathField#MathField";

/**
 * A text field that may contain math as `$...$` LaTeX (what the docx importer
 * produces). The admin shows a live KaTeX preview under the input.
 */
export function mathField(
  name: string,
  label: string,
  opts: {
    required?: boolean;
    rows?: number;
    /** `false` hides the help text (e.g. in narrow side-by-side fields). */
    description?: string | false;
    width?: string;
    /** Short toolbar for narrow side-by-side fields (answers). */
    compact?: boolean;
    validate?: TextareaField["validate"];
    /** Show the field only when this returns true (e.g. depending on a sibling select). */
    condition?: NonNullable<TextareaField["admin"]>["condition"];
  } = {},
): TextareaField {
  return {
    name,
    label,
    type: "textarea",
    required: opts.required,
    validate: opts.validate,
    admin: {
      rows: opts.rows ?? 2,
      width: opts.width,
      // The toolbar and ⓘ Súgó explain the syntax, so no default help line under every field.
      description: opts.description === false ? undefined : opts.description,
      components: { Field: COMPONENT },
      custom: { compact: !!opts.compact },
      ...(opts.condition ? { condition: opts.condition } : {}),
    },
  };
}
