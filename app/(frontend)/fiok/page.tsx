import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { LoginNotice } from "@/components/auth/Notices";
import { ParentInvite } from "@/components/auth/ParentInvite";
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { getCurrentViewer } from "@/lib/access/server";

export const metadata: Metadata = { title: "Fiókom" };

export default function AccountPage() {
  return (
    <>
      <PageHeader eyebrow="Fiók" title="Fiókom" />
      <Container className="max-w-3xl">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-navy-50" />}>
          <Account />
        </Suspense>
      </Container>
    </>
  );
}

async function Account() {
  const viewer = await getCurrentViewer();
  if (!viewer) return <LoginNotice />;
  const { user, access, family } = viewer;
  const until = user.planValidUntil
    ? new Date(user.planValidUntil).toLocaleDateString("hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Bucharest" })
    : null;

  return (
    <div className="space-y-6">
      {user.mustChangePassword && (
        <div role="alert" className="rounded-2xl border border-gold-400/60 bg-gold-100/70 p-5">
          <p className="font-display text-lg font-semibold text-navy-800">Válassz saját jelszót</p>
          <p className="mt-1 text-navy-700">Ideiglenes jelszóval léptél be. A folytatáshoz adj meg egy új jelszót.</p>
        </div>
      )}

      <section className="card p-6">
        <h2 className="font-display text-lg font-semibold text-navy-800">Adataim</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Név</dt>
            <dd className="font-semibold text-ink">{user.name || "—"}</dd>
          </div>
          <div>
            <dt className="text-muted">E-mail</dt>
            <dd className="font-semibold text-ink">{user.email}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted">Hozzáférés</dt>
            <dd className="font-semibold text-ink">
              {user.role === "parent"
                ? "Szülői fiók – a gyerekeid anyagait és eredményeit látod"
                : access.all
                ? `Minden anyag${user.plan === "full" && until ? ` (Teljes csomag, ${until}-ig)` : ""}`
                : access.topics.length || access.tests.length
                  ? `Az ingyenes anyagok, valamint ${access.topics.length} témakör és ${access.tests.length} próbatétel a tanárodtól`
                  : "Az ingyenes anyagok"}
            </dd>
          </div>
          {access.groups.length > 0 && (
            <div className="sm:col-span-2">
              <dt className="text-muted">Csoport</dt>
              <dd className="font-semibold text-ink">{access.groups.join(", ")}</dd>
            </div>
          )}
        </dl>
      </section>

      {user.role === "parent" && (
        <section className="card p-6">
          <h2 className="font-display text-lg font-semibold text-navy-800">Gyerekeim</h2>
          {family.length ? (
            <>
              <ul className="mt-3 space-y-1 text-ink">
                {family.map((c) => (
                  <li key={c.id}>
                    <strong>{c.name || c.email}</strong>
                    {c.name && <span className="text-muted"> · {c.email}</span>}
                  </li>
                ))}
              </ul>
              <Link href="/gyerekeim" className="btn-primary mt-4">
                Eredmények megtekintése
              </Link>
            </>
          ) : (
            <p className="mt-2 text-muted">Még nincs gyermek a fiókodhoz kapcsolva. A tanár vagy a gyermeked tud hozzáadni.</p>
          )}
        </section>
      )}

      {user.role === "student" && (
        <section className="card p-6">
          <h2 className="font-display text-lg font-semibold text-navy-800">Szülői követés</h2>
          <p className="mt-1 text-muted">
            A szülőd saját fiókot kap, és látja az eredményeidet és a megoldott feladataidat. A tananyagot ugyanúgy látja, mint te.
          </p>
          {family.length > 0 && (
            <p className="mt-3 text-sm text-ink">
              Követi az eredményeidet: <strong>{family.map((p) => p.name || p.email).join(", ")}</strong>
            </p>
          )}
          <ParentInvite />
        </section>
      )}

      <section className="card p-6" id="jelszo">
        <h2 className="font-display text-lg font-semibold text-navy-800">{user.mustChangePassword ? "Új jelszó megadása" : "Jelszó módosítása"}</h2>
        <div className="mt-4 max-w-md">
          <PasswordChangeForm />
        </div>
      </section>
    </div>
  );
}
