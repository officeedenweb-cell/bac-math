"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const MESSAGES = {
  created: "Elküldtük a meghívót – a szülőd e-mailben kap egy linket a jelszava beállításához.",
  linked: "A szülőd már használja a BACmath-ot: hozzáadtuk a fiókjához, és értesítettük.",
  already: "Ez a szülő már követi az eredményeidet.",
} as const;

/** Account page (students): invite a parent who will follow the results. */
export function ParentInvite() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/family/invite-parent", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json()) as { outcome?: keyof typeof MESSAGES; error?: string };
      if (!res.ok || !json.outcome) throw new Error(json.error ?? "A meghívás nem sikerült.");
      setMsg({ ok: true, text: MESSAGES[json.outcome] });
      setEmail("");
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "A meghívás nem sikerült." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-[1_1_16rem]">
        <span className="mb-1.5 block text-sm font-semibold text-navy-800">Szülő e-mail címe</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="pl. anya@gmail.com"
          autoComplete="off"
          className="input"
        />
      </label>
      <button type="submit" disabled={busy} className="btn-primary">
        {busy ? "Küldés…" : "Meghívom"}
      </button>
      {msg && (
        <p role="status" className={`basis-full text-sm font-semibold ${msg.ok ? "text-ok-600" : "text-bad-600"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
