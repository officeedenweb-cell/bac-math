import Link from "next/link";
import { ViewerSwitch } from "@/components/auth/ViewerSwitch";
import type { PlanCard, SiteTexts } from "@/lib/content/site-texts";

/**
 * The two package cards (Ingyenes / Teljes csomag), texts from the admin
 * (Oldalszövegek → Csomagok). Used on /csomagok and on the home page.
 */
export function Plans({ texts }: { texts: SiteTexts["plans"] }) {
  return (
    <>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Card plan={texts.free} />
        <Card plan={texts.full} featured />
      </div>
      {texts.note.trim() && <p className="mt-6 text-center text-sm text-muted">{texts.note}</p>}
    </>
  );
}

function Card({ plan, featured = false }: { plan: PlanCard; featured?: boolean }) {
  const price = plan.price.trim();
  return (
    <section
      className={`card relative flex flex-col p-6 sm:p-8 ${featured ? "border-2 border-teal-500 shadow-lg shadow-teal-900/5" : ""}`}
      aria-label={plan.name}
    >
      {featured && (
        <span className="absolute -top-3 left-6 rounded-full bg-teal-600 px-3 py-1 text-xs font-bold tracking-wide text-white uppercase">
          Mindent megnyit
        </span>
      )}
      <h3 className="font-display text-2xl font-bold text-navy-800">{plan.name}</h3>
      <p className="mt-3">
        <span className="font-display text-3xl font-bold text-navy-800">{price || "Hamarosan"}</span>
      </p>
      {plan.priceNote && <p className="text-sm text-muted">{plan.priceNote}</p>}
      {plan.lead && <p className="mt-4 text-muted">{plan.lead}</p>}

      <ul className="mt-5 flex-1 space-y-2.5">
        {plan.items.map((it, i) => (
          <li key={i} className="flex gap-3">
            <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" className="mt-1 shrink-0 text-teal-600">
              <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-ink">
              {it.text}
              {it.soon && (
                <span className="ml-2 inline-block rounded-full bg-gold-100 px-2 py-0.5 align-middle text-xs font-semibold text-navy-800">
                  Hamarosan
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        {featured ? (
          // No online payment yet: the button only shows the label (e.g. "Hamarosan").
          <span aria-disabled className="btn-secondary block w-full cursor-default text-center opacity-70">
            {plan.button}
          </span>
        ) : (
          <ViewerSwitch
            guest={
              <Link href="/regisztracio" className="btn-primary block w-full text-center">
                {plan.button}
              </Link>
            }
            member={<p className="rounded-xl bg-teal-50 px-4 py-2.5 text-center text-sm font-semibold text-teal-700">Már regisztráltál ✓</p>}
          />
        )}
      </div>
    </section>
  );
}
