import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Belépés" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <h1 className="text-center font-display text-3xl font-bold text-navy-800">Belépés</h1>
      <p className="mt-2 mb-8 text-center text-muted">Lépj be, és folytasd ott, ahol abbahagytad.</p>
      {/* useSearchParams() reads the request URL, so it streams inside Suspense. */}
      <Suspense fallback={<div className="card h-96 animate-pulse" />}>
        <AuthForm mode="login" />
      </Suspense>
    </div>
  );
}
