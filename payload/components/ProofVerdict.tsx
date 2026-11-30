"use client";
import { useState } from "react";

const LABEL: Record<string, string> = {
  "self-ok": "A diák szerint sikerült",
  "self-bad": "A diák szerint nem sikerült",
  "teacher-ok": "Elfogadtad",
  "teacher-bad": "Nem fogadtad el",
};

/** The teacher accepts or rejects a student's proof (overrules the student's own assessment). */
export function ProofVerdict({ resultId, rowId, assessment }: { resultId: number | string; rowId: string; assessment?: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function decide(ok: boolean) {
    setBusy(true);
    setError("");
    const res = await fetch("/api/attempts/teacher-check", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resultId, rowId, ok }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) setError("Nem sikerült menteni, próbáld újra.");
    // A full reload: router.refresh() re-initialises Payload's edit form in a loop.
    else window.location.reload();
  }

  return (
    <div className="bm-proof-verdict">
      <span className={`bm-proof-verdict__status ${assessment?.endsWith("ok") ? "is-ok" : assessment ? "is-bad" : ""}`}>
        {assessment ? LABEL[assessment] : "A diák még nem értékelte"}
      </span>
      <button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy} onClick={() => decide(true)}>
        ✓ Elfogadom
      </button>
      <button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy} onClick={() => decide(false)}>
        ✗ Nem fogadom el
      </button>
      {error && <span className="bm-missing">{error}</span>}
    </div>
  );
}
