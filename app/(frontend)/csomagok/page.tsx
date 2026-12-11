import type { Metadata } from "next";
import { Plans } from "@/components/Plans";
import { PageHeader } from "@/components/layout/PageHeader";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Csomagok" };

export default async function PlansPage() {
  const p = (await getSiteTexts()).plans;
  return (
    <>
      <PageHeader eyebrow={p.eyebrow} title={p.title} lead={p.lead} />
      <div className="mx-auto max-w-4xl px-4 pt-6 pb-16 sm:px-6">
        <Plans texts={p} />
      </div>
    </>
  );
}
