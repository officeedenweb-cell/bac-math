import type { Metadata } from "next";
import { Suspense } from "react";
import { SetPasswordForm } from "@/components/auth/SetPasswordForm";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Jelszó beállítása", robots: { index: false } };

export default async function SetPasswordPage() {
  const consent = (await getSiteTexts()).legal.consent;
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <h1 className="text-center font-display text-3xl font-bold text-navy-800">Jelszó beállítása</h1>
      <p className="mt-2 mb-8 text-center text-muted">Válassz jelszót a BACmath fiókodhoz. Mentés után rögtön belépsz.</p>
      {/* useSearchParams() reads the token from the URL, so it streams inside Suspense. */}
      <Suspense fallback={<div className="card h-72 animate-pulse" />}>
        <SetPasswordForm consentText={consent} />
      </Suspense>
    </div>
  );
}
