import Link from "next/link";
import type { Payload } from "payload";
import { addDays, localWeekday, weekKeyOf, weekLabel } from "../../lib/weekly";

const relTitle = (v: unknown) => (v && typeof v === "object" && "title" in v ? String((v as { title: string }).title) : "");

/**
 * Sidebar, under the quick links: what needs regular attention, with its state –
 * this week's and next week's practice set, and the flashcard decks (published / still in draft).
 * Green = done, amber = to do (next week only from Thursday on, before that it is just shown).
 */
export async function WeeklyNav({ payload }: { payload: Payload }) {
  const now = new Date();
  const thisWeek = weekKeyOf(now);
  const nextWeek = addDays(thisWeek, 7);
  const [entries, drafts, published] = await Promise.all([
    payload.find({ collection: "weekly-practice", where: { week: { in: [thisWeek, nextWeek] } }, depth: 1, pagination: false, overrideAccess: true }),
    payload.count({ collection: "flashcard-decks", where: { status: { equals: "draft" } }, overrideAccess: true }),
    payload.count({ collection: "flashcard-decks", where: { status: { equals: "published" } }, overrideAccess: true }),
  ]);
  const entry = (w: string) => entries.docs.find((e) => e.week === w);
  const cur = entry(thisWeek);
  const next = entry(nextWeek);
  const nextUrgent = !next && localWeekday(now) >= 3;

  return (
    <div className="bm-weeklynav" aria-label="Heti teendők">
      <p className="bm-weeklynav__title">★ Heti teendők</p>

      <Link href="/admin/collections/weekly-practice" className="bm-weeklynav__item">
        <span className="bm-weeklynav__name">Heti gyakorló</span>
        <span className={`bm-weeklynav__state ${cur ? "is-ok" : "is-todo"}`}>
          {cur ? `✓ E hét: ${relTitle(cur.practiceSet)}${cur.auto ? " (a rendszer választotta)" : ""}` : `! E hét (${weekLabel(thisWeek)}): nincs kiválasztva`}
        </span>
        <span className={`bm-weeklynav__state ${next ? "is-ok" : nextUrgent ? "is-todo" : "is-wait"}`}>
          {next ? `✓ Jövő hét: ${relTitle(next.practiceSet)}` : `${nextUrgent ? "!" : "○"} Jövő hét (${weekLabel(nextWeek)}): még nincs`}
        </span>
      </Link>

      <Link
        href={drafts.totalDocs ? "/admin/collections/flashcard-decks?where[status][equals]=draft" : "/admin/collections/flashcard-decks"}
        className="bm-weeklynav__item"
      >
        <span className="bm-weeklynav__name">
          Képletkártyák <span className="bm-weeklynav__new">új</span>
        </span>
        {published.totalDocs > 0 && <span className="bm-weeklynav__state is-ok">✓ {published.totalDocs} pakli látható a diákoknak</span>}
        {drafts.totalDocs > 0 && <span className="bm-weeklynav__state is-todo">! {drafts.totalDocs} pakli vázlat – átnézésre vár</span>}
        {!published.totalDocs && !drafts.totalDocs && <span className="bm-weeklynav__state is-wait">○ Még nincs pakli</span>}
      </Link>
    </div>
  );
}
