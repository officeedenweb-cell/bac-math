import type { Metadata } from "next";
import { Suspense } from "react";
import { DeckGrid, type DeckSummary } from "@/components/flashcards/DeckGrid";
import { Container, PageHeader } from "@/components/layout/PageHeader";
import { canAccess } from "@/lib/access/compute";
import { getCurrentViewer } from "@/lib/access/server";
import { getFlashcardDecks } from "@/lib/data/flashcards";

export const metadata: Metadata = { title: "Képletkártyák" };

export default function FlashcardsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Képletek tanulása"
        title="Képletkártyák"
        lead="Fordítsd meg a kártyát, és jelöld, hogy tudtad-e a képletet. Egy körben a pakli minden kártyája egyszer jön elő – amit nem tudtál, legközelebb a kör elejére kerül."
      />
      <Container>
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-navy-50" aria-label="Betöltés…" />}>
          <Decks />
        </Suspense>
      </Container>
    </>
  );
}

async function Decks() {
  const [decks, viewer] = await Promise.all([getFlashcardDecks(), getCurrentViewer()]);
  const staff = viewer?.user.role === "admin";
  const visible = decks.filter((d) => d.status === "published" || staff);
  if (!visible.length) return <p className="text-muted">A képletkártyák hamarosan elérhetők.</p>;

  // Grouped like the formula collections (Segédanyagok), in the categories' order.
  const byCat = new Map<string, { title: string; order: number; decks: DeckSummary[] }>();
  for (const d of visible) {
    const key = d.category?.title ?? "Egyéb";
    const g = byCat.get(key) ?? { title: key, order: d.category?.order ?? 9999, decks: [] };
    g.decks.push({
      id: d.id,
      slug: d.slug,
      title: d.title,
      ...(d.description ? { description: d.description } : {}),
      cardIds: d.cards.map((c) => c.id),
      locked: !canAccess(viewer?.access ?? null, { access: d.access }),
      draft: d.status === "draft",
    });
    byCat.set(key, g);
  }
  return <DeckGrid groups={[...byCat.values()].sort((a, b) => a.order - b.order)} />;
}
