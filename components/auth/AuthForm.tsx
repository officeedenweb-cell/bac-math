"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { login, logout, register, useViewer } from "@/lib/auth/client";
import { ConsentCheckbox } from "./ConsentCheckbox";
import { PasswordInput } from "./PasswordInput";

/** Login / registration against the Payload users collection. */
export function AuthForm({ mode, consentText }: { mode: "login" | "register"; consentText?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const back = params.get("vissza");
  const next = back && back.startsWith("/") && !back.startsWith("//") ? back : "/probatetelek";
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const viewer = useViewer();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    const name = String(data.get("name") ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Adj meg egy érvényes e-mail címet.");
    if (mode === "register" && !name.trim()) return setError("Add meg a neved.");
    if (mode === "register" && password.length < 8) return setError("A jelszó legalább 8 karakter legyen.");
    if (mode === "register" && !data.get("consent")) return setError("A regisztrációhoz fogadd el a feltételeket.");
    if (!password) return setError("Add meg a jelszavad.");

    setBusy(true);
    setError(null);
    try {
      const viewer = mode === "login" ? await login(email, password) : await register(name, email, password);
      // First login with the teacher's temporary password: choose your own first.
      router.push(viewer.user.mustChangePassword ? "/fiok" : next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Valami hiba történt. Próbáld újra!");
      setBusy(false);
    }
  }

  const other = mode === "login" ? "/regisztracio" : "/belepes";
  const otherHref = back ? `${other}?vissza=${encodeURIComponent(back)}` : other;

  // Already logged in (and not in the middle of logging in here): no form, no "Regisztráció" link.
  if (viewer && !busy) {
    return (
      <div className="card space-y-4 p-6 text-center sm:p-8">
        <p className="text-ink">
          Már be vagy jelentkezve: <strong className="text-navy-800">{viewer.user.name || viewer.user.email}</strong>
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={next} className="btn-primary">
            Tovább
          </Link>
          <Link href="/fiok" className="btn-secondary">
            Fiókom
          </Link>
        </div>
        <p className="text-sm text-muted">
          Nem te vagy?{" "}
          <button type="button" onClick={logout} className="font-semibold text-teal-700 hover:underline">
            Kilépés
          </button>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-6 sm:p-8" noValidate>
      {mode === "register" && <Field label="Teljes név" name="name" autoComplete="name" />}
      <Field label="E-mail cím" name="email" type="email" autoComplete="email" />
      <Field
        label={mode === "login" ? "Jelszó" : "Jelszó (legalább 8 karakter)"}
        name="password"
        type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"}
      />
      {error && (
        <p role="alert" className="rounded-lg bg-bad-50 px-3 py-2 text-sm font-semibold text-bad-600">
          {error}
        </p>
      )}
      {mode === "register" && <ConsentCheckbox text={consentText ?? ""} />}
      <button type="submit" disabled={busy} className="btn-primary w-full py-3">
        {busy ? "Egy pillanat…" : mode === "login" ? "Belépés" : "Fiók létrehozása"}
      </button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? "Még nincs fiókod?" : "Van már fiókod?"}{" "}
        <Link href={otherHref} className="font-semibold text-teal-700 hover:underline">
          {mode === "login" ? "Regisztrálj ingyen" : "Lépj be"}
        </Link>
      </p>
      {mode === "login" && (
        <p className="text-center text-sm">
          <Link href="/elfelejtett-jelszo" className="font-semibold text-teal-700 hover:underline">
            Elfelejtetted a jelszavad?
          </Link>
        </p>
      )}
      {mode === "login" && (
        <p className="rounded-lg bg-navy-50 px-3 py-2 text-xs text-navy-800">
          A tanárod felvett egy csoportba? Az e-mailben kapott „Jelszó beállítása” linkkel választhatsz jelszót, utána itt léphetsz be.
        </p>
      )}
    </form>
  );
}

function Field({ label, name, type = "text", autoComplete }: { label: string; name: string; type?: string; autoComplete?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-navy-800">{label}</span>
      {type === "password" ? (
        <PasswordInput name={name} autoComplete={autoComplete ?? "current-password"} />
      ) : (
        <input name={name} type={type} autoComplete={autoComplete} required className="input" />
      )}
    </label>
  );
}
