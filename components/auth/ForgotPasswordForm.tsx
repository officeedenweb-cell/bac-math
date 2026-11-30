"use client";
import Link from "next/link";
import { useState } from "react";
import { requestPasswordReset } from "@/lib/auth/client";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Adj meg egy érvényes e-mail címet.");
    setBusy(true);
    setError(null);
    await requestPasswordReset(email);
    setSent(true);
    setBusy(false);
  }

  if (sent) {
    return (
      <div role="status" className="card p-6 text-center">
        <p className="font-semibold text-navy-800">Ha ezzel a címmel van fiók, elküldtük a linket.</p>
        <p className="mt-2 text-sm text-muted">Nézd meg a beérkező leveleidet (és a spam mappát is). A link 1 óráig érvényes.</p>
        <Link href="/belepes" className="btn-secondary mt-5">
          Vissza a belépéshez
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-6 sm:p-8" noValidate>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-navy-800">E-mail cím</span>
        <input name="email" type="email" autoComplete="email" required className="input" />
      </label>
      {error && (
        <p role="alert" className="rounded-lg bg-bad-50 px-3 py-2 text-sm font-semibold text-bad-600">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-primary w-full py-3">
        {busy ? "Küldés…" : "Link küldése"}
      </button>
    </form>
  );
}
