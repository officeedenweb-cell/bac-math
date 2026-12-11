import Link from "next/link";
import { connection } from "next/server";
import { Icon } from "@/components/Icon";
import { getFlashcardDecks } from "@/lib/data/flashcards";
import { getWeeklyPractice } from "@/lib/data/weekly";
import { weekKeyOf } from "@/lib/weekly";

/**
 * Home page, right under the hero: the two things to do every day – this week's
 * practice set and the formula flashcards. Render inside <Suspense> (reads today's date).
 */
export async function DailyPractice() {
  await connection();
  const [weekly, decks] = await Promise.all([getWeeklyPractice(weekKeyOf(new Date())), getFlashcardDecks()]);
  const published = decks.filter((d) => d.status === "published");
  if (!weekly && !published.length) return null;
  const cards = published.reduce((n, d) => n + d.cards.length, 0);

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <p className="eyebrow">Gyakorolj minden nap</p>
      <h2 className="mt-1 font-display text-2xl font-bold text-navy-800 sm:text-3xl">Napi 10 perc, és megy a matek</h2>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {weekly && (
          <Link
            href="/heti-gyakorlo"
            className="group relative flex flex-col rounded-3xl bg-navy-800 p-6 text-white shadow-lg shadow-navy-900/10 transition hover:-translate-y-0.5 hover:shadow-xl sm:p-7"
          >
            <span className="absolute top-5 right-5 rounded-full bg-gold-400 px-3 py-1 text-xs font-bold text-navy-900">★ E HETI</span>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-gold-400">
              <Icon name="pencil" size={26} />
            </span>
            <p className="mt-4 text-sm font-semibold text-gold-400">Heti gyakorló · {weekly.label}</p>
            <p className="mt-1 pr-16 font-display text-2xl font-bold">{weekly.set.title}</p>
            <p className="mt-2 flex-1 text-navy-100">
              {weekly.topic ? `${weekly.topic.title} · ` : ""}
              {weekly.set.items.length} feladat megoldással. Minden hétfőn új feladatsor.
            </p>
            <span className="btn-primary mt-5 self-start bg-gold-400 text-navy-900 group-hover:bg-gold-100">Megoldom a heti feladatokat →</span>
          </Link>
        )}
        {published.length > 0 && (
          <Link
            href="/kepletkartyak"
            className="group relative flex flex-col rounded-3xl border-2 border-teal-500 bg-white p-6 shadow-lg shadow-teal-900/5 transition hover:-translate-y-0.5 hover:shadow-xl sm:p-7"
          >
            <span className="absolute top-5 right-5 rounded-full bg-teal-600 px-3 py-1 text-xs font-bold text-white">ÚJ</span>
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <Icon name="formula" size={26} />
            </span>
            <p className="mt-4 text-sm font-semibold text-teal-700">Képletkártyák · {published.length} pakli</p>
            <p className="mt-1 pr-16 font-display text-2xl font-bold text-navy-800">Tanuld meg a képleteket játékosan</p>
            <p className="mt-2 flex-1 text-muted">
              {cards} képlet az érettségire: fordítsd meg a kártyát, és jelöld, ha tudtad. Amit nem tudtál, legközelebb elöl kezdesz vele.
            </p>
            <span className="btn-primary mt-5 self-start">Kártyázom →</span>
          </Link>
        )}
      </div>
    </section>
  );
}
