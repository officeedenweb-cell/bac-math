"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { acceptTerms, setPasswordWithToken } from "@/lib/auth/client";
import { ConsentCheckbox } from "./ConsentCheckbox";
import { PasswordInput } from "./PasswordInput";

const MIN = 8;

/** Choose a password with the one-time link from the invite / "forgot password" email. */
export function SetPasswordForm({ consentText }: { consentText: string }) {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!token) {
    return (
      <div className="card p-6 text-center">
        <p className="text-muted">Ez a link hiányos. Nyisd meg újra a levélben kapott linket, vagy kérj újat.</p>
        <Link href="/elfelejtett-jelszo" className="btn-primary mt-5">
          Új link kérése
        </Link>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const pw = String(data.get("password") ?? "");
    if (pw.length < MIN) return setError(`A jelszó legalább ${MIN} karakter legyen.`);
    if (pw !== String(data.get("again") ?? "")) return setError("A két jelszó nem egyezik.");
    if (!data.get("consent")) return setError("A folytatáshoz fogadd el a feltételeket.");
    setBusy(true);
    setError(null);
    try {
      const viewer = await setPasswordWithToken(token, pw);
      await acceptTerms();
      router.push(viewer.user.role === "parent" ? "/gyerekeim" : "/probatetelek");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "A jelszó beállítása nem sikerült.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-6 sm:p-8" noValidate>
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
        <div role="alert" className="rounded-lg bg-bad-50 px-3 py-2 text-sm font-semibold text-bad-600">
          {error}
          {/lejárt/.test(error) && (
            <Link href="/elfelejtett-jelszo" className="mt-1 block underline">
              Új link kérése
            </Link>
          )}
        </div>
      )}
      <ConsentCheckbox text={consentText} />
      <button type="submit" disabled={busy} className="btn-primary w-full py-3">
        {busy ? "Mentés…" : "Jelszó mentése és belépés"}
      </button>
    </form>
  );
}
