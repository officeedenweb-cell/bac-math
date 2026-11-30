"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { changePassword } from "@/lib/auth/client";
import { PasswordInput } from "./PasswordInput";

const MIN = 8;

/** New password + confirmation. Used for the forced first-login change and on the account page. */
export function PasswordChangeForm({ onDone }: { onDone?: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const pw = String(data.get("password") ?? "");
    const again = String(data.get("again") ?? "");
    if (pw.length < MIN) return setError(`A jelszó legalább ${MIN} karakter legyen.`);
    if (pw !== again) return setError("A két jelszó nem egyezik.");
    setBusy(true);
    setError(null);
    try {
      await changePassword(pw);
      form.reset();
      setDone(true);
      onDone?.();
      router.refresh(); // re-render server gates with the new session
    } catch (err) {
      setError(err instanceof Error ? err.message : "A jelszó módosítása nem sikerült.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-navy-800">Új jelszó</span>
        <PasswordInput name="password" autoComplete="new-password" minLength={MIN} />
        <span className="mt-1 block text-xs text-muted">Legalább {MIN} karakter.</span>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-navy-800">Új jelszó még egyszer</span>
        <PasswordInput name="again" autoComplete="new-password" minLength={MIN} />
      </label>
      {error && (
        <p role="alert" className="rounded-lg bg-bad-50 px-3 py-2 text-sm font-semibold text-bad-600">
          {error}
        </p>
      )}
      {done && !error && (
        <p role="status" className="rounded-lg bg-ok-50 px-3 py-2 text-sm font-semibold text-ok-600">
          Az új jelszavad mentve.
        </p>
      )}
      <button type="submit" disabled={busy} className="btn-primary w-full py-3">
        {busy ? "Mentés…" : "Jelszó mentése"}
      </button>
    </form>
  );
}
