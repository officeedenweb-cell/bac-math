import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Elfelejtett jelszó" };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <h1 className="text-center font-display text-3xl font-bold text-navy-800">Elfelejtett jelszó</h1>
      <p className="mt-2 mb-8 text-center text-muted">Add meg az e-mail címed, és küldünk egy linket, amellyel új jelszót állíthatsz be.</p>
      <ForgotPasswordForm />
    </div>
  );
}
