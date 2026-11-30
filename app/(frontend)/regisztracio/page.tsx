import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Ingyenes regisztráció" };

export default async function RegisterPage() {
  const consent = (await getSiteTexts()).legal.consent;
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <h1 className="text-center font-display text-3xl font-bold text-navy-800">Ingyenes regisztráció</h1>
      <p className="mt-2 mb-8 text-center text-muted">Az 1. próbatétel és a témakörök ingyenesen elérhetők.</p>
      {/* useSearchParams() reads the request URL, so it streams inside Suspense. */}
      <Suspense fallback={<div className="card h-96 animate-pulse" />}>
        <AuthForm mode="register" consentText={consent} />
      </Suspense>
    </div>
  );
}
