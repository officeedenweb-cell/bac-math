/**
 * Server-side gate. Children are rendered (and their data sent to the browser)
 * ONLY if the viewer may see them, so correct answers of locked content never
 * reach the client. Streams inside <Suspense> because it reads the request cookie.
 */
import { Suspense, type ReactNode } from "react";
import { canAccess, type ContentRef } from "@/lib/access/compute";
import { getCurrentViewer } from "@/lib/access/server";
import { LockedNotice, LoginNotice } from "./Notices";
import { PasswordChangeForm } from "./PasswordChangeForm";

/**
 * `guest`: what a visitor who is NOT logged in gets instead of the login notice
 * (e.g. the free sample of a test). Logged-in users always get `children` or the lock.
 */
export function Protected({ need, children, guest }: { need: ContentRef; children: ReactNode; guest?: ReactNode }) {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-navy-50" aria-label="Betöltés…" />}>
      <Gate need={need} guest={guest}>
        {children}
      </Gate>
    </Suspense>
  );
}

async function Gate({ need, children, guest }: { need: ContentRef; children: ReactNode; guest?: ReactNode }) {
  const viewer = await getCurrentViewer();
  if (!viewer) return guest ? <>{guest}</> : <LoginNotice />;
  if (viewer.user.mustChangePassword) {
    return (
      <div className="card mx-auto max-w-lg p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-navy-800">Válassz saját jelszót</h2>
        <p className="mt-2 text-muted">
          Ez az első belépésed az ideiglenes jelszóval. A folytatáshoz adj meg egy új jelszót, amit csak te ismersz.
        </p>
        <div className="mt-6">
          <PasswordChangeForm />
        </div>
      </div>
    );
  }
  if (!canAccess(viewer.access, need)) return <LockedNotice />;
  return <>{children}</>;
}
