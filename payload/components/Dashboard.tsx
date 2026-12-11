import Link from "next/link";
import type { Payload, TypedUser } from "payload";
import { EXAM_PARTS, partLabel } from "../../lib/content/types";
import { PRACTICE_TARGET, testItemHref } from "./links";
import { addDays, localWeekday, weekKeyOf, weekLabel } from "../../lib/weekly";

/** Server-side, per request (the dashboard is never cached). */
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const ACTIONS = [
  { href: "/admin/feltoltes?mit=kviz", icon: "✓", title: "Kvíz feltöltése" },
  { href: "/admin/feltoltes?mit=gyakorlo", icon: "✎", title: "Gyakorló feladatok" },
  { href: "/admin/collections/weekly-practice", icon: "★", title: "Heti gyakorló" },
  { href: "/admin/collections/flashcard-decks", icon: "▣", title: "Képletkártyák" },
  { href: "/admin/feltoltes?mit=teszt", icon: "▤", title: "Próbatétel feltöltése" },
  { href: "/admin/megoldovideok", icon: "▶", title: "Videók" },
  { href: "/admin/temakorok-attekintes", icon: "▦", title: "Témakörök áttekintése" },
  { href: "/admin/collections/groups/create", icon: "☺", title: "Diákok hozzáadása" },
];

type Todo = { text: string; href: string; detail?: string; quiet?: boolean };

/** Part I of the Romanian BAC always has this many tasks. */
const PART1_ITEMS = 6;

/**
 * Personal start page of the admin: greeting, the everyday tasks as big buttons,
 * what is on the site, and a to-do list of what is still missing (each links there).
 */
export async function WelcomeDashboard({ payload, user }: { payload: Payload; user?: TypedUser | null }) {
  const all = { pagination: false, depth: 0, overrideAccess: true } as const;
  const [topics, quizzes, practice, tests, resources, students, groups, attempts] = await Promise.all([
    payload.find({ collection: "topics", ...all, sort: "sortKey" }),
    payload.find({ collection: "quizzes", ...all }),
    payload.find({ collection: "practice-sets", ...all }),
    payload.find({ collection: "tests", ...all, sort: "number" }),
    payload.find({ collection: "resources", ...all }),
    payload.count({ collection: "users", where: { role: { equals: "student" } }, overrideAccess: true }),
    payload.count({ collection: "groups", overrideAccess: true }),
    payload.count({ collection: "results", where: { createdAt: { greater_than: daysAgo(7) } }, overrideAccess: true }),
  ]);
  // Heti gyakorló: this week and next week.
  const thisWeek = weekKeyOf(new Date());
  const nextWeek = addDays(thisWeek, 7);
  const weeklyEntries = await payload.find({ collection: "weekly-practice", where: { week: { in: [thisWeek, nextWeek] } }, ...all });
  const weekSet = (w: string) => weeklyEntries.docs.some((e) => e.week === w);
  const idOf = (v: unknown) => Number(v && typeof v === "object" && "id" in v ? (v as { id: number }).id : v);

  const questionCount = quizzes.docs.reduce((n, q) => n + (q.questions?.length ?? 0), 0);
  const practiceItems = practice.docs.flatMap((p) => p.items ?? []);
  const testItems = tests.docs.flatMap((t) => EXAM_PARTS.flatMap((p) => t[`part${p}`]?.items ?? []));
  const withVideo = testItems.filter((i) => !!i.video).length;
  const videoPct = testItems.length ? Math.round((withVideo / testItems.length) * 100) : 0;
  const topicsWithVideo = topics.docs.filter((t) => !!t.video).length;
  const topicVideoPct = topics.docs.length ? Math.round((topicsWithVideo / topics.docs.length) * 100) : 0;

  // ---- To-do list: one line per KIND of missing content (with a count and a few examples), each
  // linking to a filtered page that lists exactly those. It stays short however much content there is.
  const todos: Todo[] = [];
  const examples = (list: string[], max = 4) => (list.length > max ? `${list.slice(0, max).join(", ")}, …` : list.join(", "));
  const topicLabel = (t: (typeof topics.docs)[number]) => t.code || t.title;

  // Items the teacher marked for herself ("Megjegyzés magamnak") come first: they are her own notes.
  const noted = tests.docs.flatMap((t) =>
    EXAM_PARTS.flatMap((p) =>
      (t[`part${p}`]?.items ?? []).flatMap((it, i) =>
        it.note?.trim() ? [{ href: testItemHref(t.id, p, i), name: `${t.title} ${partLabel(p)} ${it.label?.trim() || i + 1}: ${it.note.trim()}` }] : [],
      ),
    ),
  );
  if (noted.length)
    todos.push({
      text: noted.length === 1 ? "1 feladatnál megjegyzést hagytál magadnak" : `${noted.length} feladatnál megjegyzést hagytál magadnak`,
      detail: examples(noted.map((x) => x.name), 3),
      href: noted[0].href,
    });

  // A topic without a group shows up under "Egyéb témakörök" (e.g. one created by a docx upload).
  const ungrouped = topics.docs.filter((t) => !t.group).map(topicLabel);
  if (ungrouped.length)
    todos.push({
      text: `${ungrouped.length} témakör nincs csoportba sorolva`,
      detail: examples(ungrouped, 6),
      href: "/admin/temakorok-attekintes?allapot=nincs-csoport",
    });

  const noTopicVideo = topics.docs.filter((t) => !t.video).map(topicLabel);
  if (noTopicVideo.length)
    todos.push({
      text: `${noTopicVideo.length} témakörnek még nincs videója`,
      detail: examples(noTopicVideo, 8),
      href: "/admin/megoldovideok?mit=temakor&allapot=hianyzik",
    });

  const videoByTest = tests.docs
    .map((t) => ({ t, n: EXAM_PARTS.flatMap((p) => t[`part${p}`]?.items ?? []).filter((i) => !i.video).length }))
    .filter((x) => x.n > 0);
  if (videoByTest.length)
    todos.push({
      text: `${testItems.length - withVideo} próbatétel-feladatnak még nincs megoldóvideója`,
      detail: examples(videoByTest.map((x) => `${x.t.title}: ${x.n}`)),
      href: "/admin/megoldovideok?mit=feladat&allapot=hianyzik",
    });

  const shortPart1 = tests.docs.filter((t) => {
    const n = t.part1?.items?.length ?? 0;
    return n > 0 && n < PART1_ITEMS;
  });
  if (shortPart1.length)
    todos.push({
      text: `${shortPart1.length} próbatétel I. részében kevesebb mint ${PART1_ITEMS} feladat van`,
      detail: examples(shortPart1.map((t) => `${t.title}: ${t.part1?.items?.length ?? 0}`)),
      href: "/admin/collections/tests",
    });

  const byFlag = (test: (t: (typeof topics.docs)[number]) => boolean) => topics.docs.filter(test).map(topicLabel);
  const quizOf = (id: number) => quizzes.docs.filter((q) => idOf(q.topic) === id);
  const setsOf = (id: number) => practice.docs.filter((p) => idOf(p.topic) === id);
  const noQuiz = byFlag((t) => !quizOf(t.id).length);
  if (noQuiz.length)
    todos.push({ text: `${noQuiz.length} témakörnek nincs kvíze`, detail: examples(noQuiz, 8), href: "/admin/temakorok-attekintes?allapot=nincs-kviz" });
  const noPractice = byFlag((t) => !setsOf(t.id).length);
  if (noPractice.length)
    todos.push({
      text: `${noPractice.length} témakörnek nincs gyakorló feladatsora`,
      detail: examples(noPractice, 8),
      href: "/admin/temakorok-attekintes?allapot=nincs-gyakorlo",
    });
  const fewPractice = byFlag((t) => {
    const n = setsOf(t.id).reduce((k, p) => k + (p.items?.length ?? 0), 0);
    return n > 0 && n < PRACTICE_TARGET;
  });
  if (fewPractice.length)
    todos.push({
      text: `${fewPractice.length} témakörben kevesebb mint ${PRACTICE_TARGET} gyakorló feladat van`,
      detail: examples(fewPractice, 8),
      href: "/admin/temakorok-attekintes?allapot=keves-gyakorlo",
    });
  const unsolvedTopics = topics.docs
    .map((t) => ({ t, n: setsOf(t.id).reduce((k, p) => k + (p.items ?? []).filter((x) => !x.answer && !x.solution).length, 0) }))
    .filter((x) => x.n > 0);
  if (unsolvedTopics.length)
    todos.push({
      text: `${unsolvedTopics.reduce((k, x) => k + x.n, 0)} gyakorló feladatnál nincs megoldás (${unsolvedTopics.length} témakörben)`,
      detail: examples(unsolvedTopics.map((x) => `${topicLabel(x.t)}: ${x.n}`), 6),
      href: "/admin/temakorok-attekintes?allapot=nincs-megoldas",
    });

  if (!resources.docs.some((r) => r.kind === "formulas" && r.file))
    todos.push({ text: "Nincs feltöltött képletgyűjtemény (PDF)", href: "/admin/collections/resources" });
  // An exam paper has its PDFs in four fields (paper HU/RO, barem RO/HU), not in "file".
  if (!resources.docs.some((r) => r.kind === "past-exam" && (r.subjectHu || r.subjectRo || r.baremRo || r.baremHu)))
    todos.push({ text: "Nincs feltöltött korábbi érettségi tétel (PDF)", href: "/admin/collections/resources" });
  // Heti gyakorló: this week, then (from Thursday on) the coming week.
  if (!weekSet(thisWeek))
    todos.push({ text: `Heti gyakorló: az e heti (${weekLabel(thisWeek)}) még nincs kiválasztva`, href: "/admin/collections/weekly-practice/create" });
  else if (localWeekday(new Date()) >= 3 && !weekSet(nextWeek))
    todos.push({ text: `Heti gyakorló: válaszd ki a jövő hetit (${weekLabel(nextWeek)})`, href: "/admin/collections/weekly-practice/create" });
  const draftDecks = await payload.find({ collection: "flashcard-decks", where: { status: { equals: "draft" } }, ...all, select: { title: true } });
  if (draftDecks.docs.length)
    todos.push({
      text: `${draftDecks.docs.length} képletkártya-pakli vázlat: nézd át, és állítsd „Közzétéve” állapotra`,
      detail: examples(draftDecks.docs.map((d) => d.title)),
      href: "/admin/collections/flashcard-decks?where[status][equals]=draft",
    });
  if (!groups.totalDocs) todos.push({ text: "Még nincs diákcsoport – add hozzá a diákjaid e-mail címét", href: "/admin/collections/groups/create" });

  // Empty parts last: until parts II–III have content, students see them as "hamarosan".
  const emptyParts = tests.docs
    .map((t) => ({ t, parts: EXAM_PARTS.filter((p) => !(t[`part${p}`]?.items ?? []).length) }))
    .filter((x) => x.parts.length);
  if (emptyParts.length)
    todos.push({
      text: `${emptyParts.length} próbatételben van még üres rész (a diák „hamarosan” jelzést lát)`,
      detail: examples(emptyParts.map((x) => `${x.t.title}: ${x.parts.map(partLabel).join(", ")}`), 3),
      href: "/admin/collections/tests",
      quiet: true,
    });

  const name = (user && "name" in user && user.name) || "";
  const hour = Number(new Intl.DateTimeFormat("hu-HU", { hour: "numeric", hour12: false, timeZone: "Europe/Bucharest" }).format(new Date()));
  const greeting = hour < 10 ? "Jó reggelt" : hour < 18 ? "Jó napot" : "Jó estét";

  return (
    <section className="bm-dash">
      <div className="bm-dash__hero">
        <div>
          <p className="bm-dash__eyebrow">BACmath · Tanári felület</p>
          <h1 className="bm-dash__title">
            {greeting}
            {name ? `, ${name}` : ""}!
          </h1>
          <p className="bm-dash__lead">Mit szeretnél ma csinálni?</p>
        </div>
        <div className="bm-dash__actions">
          <a href="/" target="_blank" rel="noreferrer" className="btn btn--style-secondary btn--size-medium">
            Weboldal megnyitása ↗
          </a>
        </div>
      </div>

      <ul className="bm-dash__tiles">
        {ACTIONS.map((a) => (
          <li key={a.href}>
            <Link href={a.href} className="bm-dash__tile">
              <span className="bm-dash__tile-icon" aria-hidden>
                {a.icon}
              </span>
              {a.title}
            </Link>
          </li>
        ))}
      </ul>

      <div className="bm-dash__grid">
        <div className="bm-dash__card">
          <h2>Teendők</h2>
          {todos.length ? (
            <>
              <p className="bm-dash__muted">Ami még hiányzik a weboldalról – kattints, és odaviszünk.</p>
              <ul className="bm-dash__todo">
                {todos.map((t) => (
                  <li key={t.text} className={t.quiet ? "is-quiet" : undefined}>
                    <Link href={t.href}>{t.text}</Link>
                    {t.detail && <span className="bm-dash__todo-detail">{t.detail}</span>}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="bm-dash__ok">Minden megvan – nincs teendő. 🎉</p>
          )}
        </div>

        <div className="bm-dash__card">
          <h2>Videók</h2>
          <p className="bm-dash__muted">
            A témakörök videói: {topicsWithVideo} / {topics.docs.length}
          </p>
          <div className="bm-dash__bar" role="img" aria-label={`${topicVideoPct}%`}>
            <span style={{ width: `${topicVideoPct}%` }} />
          </div>
          <p className="bm-dash__muted" style={{ marginTop: 14 }}>
            A próbatétel-feladatok megoldóvideói: {withVideo} / {testItems.length}
          </p>
          <div className="bm-dash__bar" role="img" aria-label={`${videoPct}%`}>
            <span style={{ width: `${videoPct}%` }} />
          </div>
          <Link href="/admin/megoldovideok" className="bm-dash__more">
            Videók kezelése →
          </Link>
        </div>
      </div>

      <h2 className="bm-dash__section">A weboldalon most</h2>
      <ul className="bm-dash__stats">
        <Stat href="/admin/collections/tests" value={tests.docs.length} label="próbatétel" sub={`${testItems.length} feladat`} />
        <Stat href="/admin/temakorok-attekintes" value={topics.docs.length} label="témakör" />
        <Stat href="/admin/collections/quizzes" value={questionCount} label="kvízkérdés" sub={`${quizzes.docs.length} kvízben`} />
        <Stat href="/admin/collections/practice-sets" value={practiceItems.length} label="gyakorló feladat" />
        <Stat href="/admin/collections/users" value={students.totalDocs} label="diák" sub={`${groups.totalDocs} csoport`} />
        <Stat href="/admin/collections/results" value={attempts.totalDocs} label="kitöltés" sub="az elmúlt 7 napban" />
      </ul>
    </section>
  );
}

function Stat({ href, value, label, sub }: { href: string; value: number; label: string; sub?: string }) {
  return (
    <li>
      <Link href={href} className="bm-dash__stat">
        <span className="bm-dash__stat-value">{value}</span>
        <span className="bm-dash__stat-label">{label}</span>
        {sub && <span className="bm-dash__stat-sub">{sub}</span>}
      </Link>
    </li>
  );
}
