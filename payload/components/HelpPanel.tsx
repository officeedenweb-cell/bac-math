"use client";
import type { UIFieldClientComponent } from "payload";

/**
 * Collapsible "ⓘ Hogyan működik?" box at the top of an edit screen, so long
 * explanations do not clutter every field. Text comes from `admin.custom.help`.
 */
export const HelpPanel: UIFieldClientComponent = ({ field }) => {
  const custom = (field.admin?.custom ?? {}) as { title?: string; help?: string[] };
  const lines = custom.help ?? [];
  if (!lines.length) return null;
  return (
    <details className="bm-help-panel">
      <summary>ⓘ {custom.title ?? "Hogyan működik?"}</summary>
      <ul>
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </details>
  );
};
