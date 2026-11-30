import type { Metadata } from "next";
import { SimpleText } from "@/components/SimpleText";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { getSiteTexts } from "@/lib/data/site-texts";

export const metadata: Metadata = { title: "Adatvédelmi tájékoztató" };

/** Text: admin → Oldalszövegek → Jogi szövegek. */
export default async function PrivacyPage() {
  const legal = (await getSiteTexts()).legal;
  return (
    <>
      <PageHeader eyebrow="Jogi tudnivalók" title={legal.privacyTitle} />
      <Container className="max-w-3xl">
        <article className="card p-6 sm:p-8">
          <SimpleText text={legal.privacyBody} />
        </article>
      </Container>
    </>
  );
}
