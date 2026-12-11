import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Protected } from "@/components/auth/Protected";
import { FlashcardPlayer } from "@/components/flashcards/FlashcardPlayer";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { getCurrentViewer } from "@/lib/access/server";
import { getFlashcardDeck, getFlashcardDecks } from "@/lib/data/flashcards";

export async function generateStaticParams() {
  return (await getFlashcardDecks()).filter((d) => d.status === "published").map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: PageProps<"/kepletkartyak/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: (await getFlashcardDeck(slug))?.title ?? "Képletkártyák" };
}

export default function DeckPage({ params }: PageProps<"/kepletkartyak/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto mt-10 h-72 max-w-2xl animate-pulse rounded-3xl bg-navy-50" aria-label="Betöltés…" />}>
      <Deck params={params} />
    </Suspense>
  );
}

async function Deck({ params }: { params: PageProps<"/kepletkartyak/[slug]">["params"] }) {
  const { slug } = await params;
  const deck = await getFlashcardDeck(slug);
  if (!deck) notFound();
  // A draft is visible only to the teacher (to check it before publishing).
  if (deck.status !== "published" && (await getCurrentViewer())?.user.role !== "admin") notFound();

  return (
    <>
      <PageHeader
        back={{ href: "/kepletkartyak", label: "Képletkártyák" }}
        eyebrow={deck.status === "draft" ? "Vázlat – a diákok még nem látják" : (deck.category?.title ?? "Képletkártyák")}
        title={deck.title}
        lead={deck.description}
      />
      <Container>
        {/* The cards (with the formulas) reach the browser only for those who may open the deck. */}
        <Protected need={{ access: deck.access }}>
          <FlashcardPlayer deckId={deck.id} cards={deck.cards} />
        </Protected>
      </Container>
    </>
  );
}
