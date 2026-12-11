import { connection } from "next/server";
import { getFlashcardDecks } from "@/lib/data/flashcards";
import { getWeeklyPractice } from "@/lib/data/weekly";
import { weekKeyOf } from "@/lib/weekly";
import { PracticeBarView } from "./PracticeBarView";

/**
 * The band under the header on every page: this week's practice set and the formula
 * flashcards – what students use most, one click away. Render inside <Suspense>
 * (which week it is depends on today).
 */
export async function PracticeBar() {
  await connection();
  const [weekly, decks] = await Promise.all([getWeeklyPractice(weekKeyOf(new Date())), getFlashcardDecks()]);
  const published = decks.filter((d) => d.status === "published");
  if (!weekly && !published.length) return null;
  return (
    <PracticeBarView
      weekly={weekly ? { title: weekly.set.title, label: weekly.label } : null}
      hasDecks={published.length > 0}
    />
  );
}

/** Same height as the band, so the page does not jump while it loads. */
export const PracticeBarFallback = () => <div className="h-11 bg-navy-800" aria-hidden />;
