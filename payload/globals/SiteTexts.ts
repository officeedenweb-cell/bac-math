import type { Field, GlobalAfterChangeHook, GlobalConfig } from "payload";
import { SITE_TEXT_DEFAULTS as D } from "../../lib/content/site-texts";
import { isStaff } from "../access";
import { helpPanel } from "../fields/help";

/** Saving the texts refreshes the website (same cache tag as the content). */
const revalidateSite: GlobalAfterChangeHook = async ({ doc }) => {
  try {
    const { revalidateTag } = await import("next/cache");
    const { CONTENT_TAG } = await import("../hooks/revalidate");
    revalidateTag(CONTENT_TAG, { expire: 0 });
  } catch {
    // Outside Next.js (scripts): nothing to refresh.
  }
  return doc;
};

const text = (name: string, label: string, defaultValue: string, description?: string): Field => ({
  name,
  label,
  type: "text",
  defaultValue,
  admin: description ? { description } : undefined,
});
const area = (name: string, label: string, defaultValue: string, rows = 3, description?: string): Field => ({
  name,
  label,
  type: "textarea",
  defaultValue,
  admin: { rows, ...(description ? { description } : {}) },
});
const pageHead = (name: string, label: string, d: { eyebrow: string; title: string; lead: string }): Field => ({
  name,
  label,
  type: "group",
  fields: [
    {
      type: "row",
      fields: [
        { ...(text("eyebrow", "Kis felirat a cím fölött", d.eyebrow) as object), admin: { width: "40%" } } as Field,
        { ...(text("title", "Cím", d.title) as object), admin: { width: "60%" } } as Field,
      ],
    },
    area("lead", "Bevezető", d.lead, 2),
  ],
});

const planCard = (name: "free" | "full", label: string): Field => {
  const d = D.plans[name];
  return {
    name,
    label,
    type: "group",
    fields: [
      {
        type: "row",
        fields: [
          { ...(text("name", "Név", d.name) as object), admin: { width: "34%" } } as Field,
          {
            ...(text("price", "Ár", d.price) as object),
            admin: { width: "33%", description: "Pl. „49 lej / hónap”. Üresen: „Hamarosan” jelenik meg." },
          } as Field,
          { ...(text("priceNote", "Megjegyzés az ár alatt", d.priceNote) as object), admin: { width: "33%" } } as Field,
        ],
      },
      area("lead", "Rövid leírás", d.lead, 2),
      {
        name: "items",
        label: "Mit tartalmaz (lista)",
        type: "array",
        defaultValue: d.items,
        fields: [
          {
            type: "row",
            fields: [
              { name: "text", label: "Pont", type: "text", required: true, admin: { width: "75%" } },
              {
                name: "soon",
                label: "„Hamarosan” jelölés",
                type: "checkbox",
                admin: { width: "25%", style: { alignSelf: "center" } },
              },
            ],
          },
        ],
      },
      text(
        "button",
        "Gomb felirata",
        d.button,
        name === "free" ? "A regisztrációra visz." : "Amíg nincs online fizetés, a gomb nem kattintható: írj ide pl. „Hamarosan”.",
      ),
    ],
  };
};

const ICONS = [
  { label: "Lap (próbatétel)", value: "test" },
  { label: "Céltábla (hibajelző)", value: "target" },
  { label: "Lejátszás (videó)", value: "video" },
  { label: "Ceruza (gyakorló)", value: "pencil" },
  { label: "Pipa (kvíz)", value: "check" },
  { label: "Keverés (vegyes)", value: "shuffle" },
  { label: "Könyv (segédanyag)", value: "book" },
  { label: "Gyökjel (képletek)", value: "formula" },
  { label: "Grafikon (eredmények)", value: "chart" },
];
const LINKS = [
  { label: "Az első próbatétel", value: "firstTest" },
  { label: "Próbatételek oldal", value: "tests" },
  { label: "Témakörök oldal", value: "topics" },
  { label: "Vegyes gyakorlás", value: "practice" },
  { label: "Segédanyagok", value: "resources" },
  { label: "Regisztráció", value: "register" },
];

/**
 * Oldalszövegek: the main texts of the website. Every field starts with the
 * current text; an emptied field falls back to it (lib/content/site-texts.ts).
 */
export const SiteTexts: GlobalConfig = {
  slug: "site-texts",
  label: "Oldalszövegek",
  admin: {
    group: "Tartalom",
    description: "A weboldal fő szövegei. Mentés után a weboldal azonnal frissül. Ha egy mezőt üresen hagysz, az eredeti szöveg jelenik meg.",
  },
  access: { read: () => true, update: isStaff },
  hooks: { afterChange: [revalidateSite] },
  fields: [
    helpPanel("help", [
      "A szövegek fülekre vannak bontva: Kezdőlap, Próbatétel, Csomagok, Oldalak fejléce, Jogi szövegek.",
      "Kapcsos zárójelben lévő szót (pl. {próbatétel}) ne írj át: a weboldal a helyére a valódi adatot írja.",
      "A jogi szövegekben: „## ” kezdetű sor = alcím, „- ” kezdetű sor = felsorolás, üres sor = új bekezdés.",
    ]),
    {
      type: "tabs",
      tabs: [
        {
          name: "home",
          label: "Kezdőlap",
          fields: [
            text("eyebrow", "Kis felirat a főcím fölött", D.home.eyebrow),
            {
              type: "row",
              fields: [
                { ...(text("titleMain", "Főcím", D.home.titleMain) as object), admin: { width: "60%" } } as Field,
                { ...(text("titleAccent", "Főcím zöld része", D.home.titleAccent) as object), admin: { width: "40%" } } as Field,
              ],
            },
            area("lead", "Bevezető", D.home.lead),
            {
              type: "row",
              fields: [
                { ...(text("trialButton", "Gomb: kipróbálás", D.home.trialButton) as object), admin: { width: "50%" } } as Field,
                { ...(text("registerButton", "Gomb: regisztráció", D.home.registerButton) as object), admin: { width: "50%" } } as Field,
              ],
            },
            area("trialNote", "Megjegyzés a gombok alatt", D.home.trialNote, 2, "{próbatétel} helyére a kipróbálható próbatétel neve kerül."),
            {
              type: "row",
              fields: [
                { ...(text("featuresEyebrow", "„Mit találsz itt?” kis felirat", D.home.featuresEyebrow) as object), admin: { width: "40%" } } as Field,
                { ...(text("featuresTitle", "„Mit találsz itt?” cím", D.home.featuresTitle) as object), admin: { width: "60%" } } as Field,
              ],
            },
            {
              name: "features",
              label: "Kártyák („Mit találsz itt?”)",
              type: "array",
              defaultValue: D.home.features,
              admin: { initCollapsed: true, components: { RowLabel: "/payload/components/RowLabels#TitleRowLabel" } },
              fields: [
                {
                  type: "row",
                  fields: [
                    { name: "icon", label: "Ikon", type: "select", required: true, options: ICONS, admin: { width: "50%" } },
                    { name: "link", label: "Hova vigyen", type: "select", required: true, options: LINKS, admin: { width: "50%" } },
                  ],
                },
                { name: "title", label: "Cím", type: "text", required: true },
                { name: "text", label: "Szöveg", type: "textarea", required: true, admin: { rows: 2 } },
              ],
            },
            text("howTitle", "„Hogyan működik?” cím", D.home.howTitle),
            {
              name: "steps",
              label: "„Hogyan működik?” lépések",
              type: "array",
              defaultValue: D.home.steps,
              admin: { initCollapsed: true, components: { RowLabel: "/payload/components/RowLabels#TitleRowLabel" } },
              fields: [
                { name: "title", label: "Cím", type: "text", required: true },
                { name: "text", label: "Szöveg", type: "textarea", required: true, admin: { rows: 2 } },
              ],
            },
            {
              type: "row",
              fields: [
                { ...(text("topicsEyebrow", "Témakörök: kis felirat", D.home.topicsEyebrow) as object), admin: { width: "40%" } } as Field,
                { ...(text("topicsTitle", "Témakörök: cím", D.home.topicsTitle) as object), admin: { width: "60%" } } as Field,
              ],
            },
            text("ctaGuestTitle", "Alsó sáv címe (látogatónak)", D.home.ctaGuestTitle),
            area("ctaGuestText", "Alsó sáv szövege (látogatónak)", D.home.ctaGuestText, 2),
            text("ctaMemberTitle", "Alsó sáv címe (bejelentkezve)", D.home.ctaMemberTitle),
            area("ctaMemberText", "Alsó sáv szövege (bejelentkezve)", D.home.ctaMemberText, 2),
          ],
        },
        {
          name: "test",
          label: "Próbatétel",
          description: "A regisztráció nélküli kipróbálás szövegei.",
          fields: [
            area("guestNote", "Kipróbálás: tájékoztató az indítás előtt", D.test.guestNote),
            text("offerTitle", "Regisztrációs ajánlat címe (az eredmény alatt)", D.test.offerTitle),
            area("offerLead", "Regisztrációs ajánlat bevezetője", D.test.offerLead, 2),
            {
              name: "offerItems",
              label: "Mit kap regisztráció után (lista)",
              type: "array",
              defaultValue: D.test.offerItems,
              fields: [{ name: "text", label: "Pont", type: "text", required: true }],
            },
            {
              type: "row",
              fields: [
                { ...(text("offerRegister", "Gomb: regisztráció", D.test.offerRegister) as object), admin: { width: "50%" } } as Field,
                { ...(text("offerLogin", "Gomb: belépés", D.test.offerLogin) as object), admin: { width: "50%" } } as Field,
              ],
            },
          ],
        },
        {
          name: "plans",
          label: "Csomagok",
          description: "A Csomagok oldal és a kezdőlap csomag-szakaszának szövegei.",
          fields: [
            {
              type: "row",
              fields: [
                { ...(text("eyebrow", "Kis felirat a cím fölött", D.plans.eyebrow) as object), admin: { width: "40%" } } as Field,
                { ...(text("title", "Cím", D.plans.title) as object), admin: { width: "60%" } } as Field,
              ],
            },
            area("lead", "Bevezető", D.plans.lead, 2),
            planCard("free", "Ingyenes csomag"),
            planCard("full", "Teljes csomag"),
            area("note", "Megjegyzés a kártyák alatt", D.plans.note, 2),
          ],
        },
        {
          name: "pages",
          label: "Oldalak fejléce",
          description: "Az oldalak tetején lévő cím és bevezető.",
          fields: [
            pageHead("tests", "Próbatételek oldal", D.pages.tests),
            pageHead("topics", "Témakörök oldal", D.pages.topics),
            pageHead("practice", "Vegyes gyakorlás oldal", D.pages.practice),
            pageHead("quizzes", "Ellenőrző kvízek oldal", D.pages.quizzes),
            pageHead("resources", "Segédanyagok oldal", D.pages.resources),
            pageHead("children", "Gyerekeim oldal (szülőknek)", D.pages.children),
          ],
        },
        {
          name: "legal",
          label: "Jogi szövegek",
          description: "Minta szövegek: a szögletes zárójeles részeket töltsd ki, és közzététel előtt érdemes jogásszal átnézetni.",
          fields: [
            area("consent", "Elfogadó jelölőnégyzet szövege (regisztrációnál)", D.legal.consent, 2),
            text("privacyTitle", "Adatvédelmi tájékoztató – cím", D.legal.privacyTitle),
            area("privacyBody", "Adatvédelmi tájékoztató – szöveg", D.legal.privacyBody, 20),
            text("termsTitle", "Felhasználási feltételek – cím", D.legal.termsTitle),
            area("termsBody", "Felhasználási feltételek – szöveg", D.legal.termsBody, 16),
          ],
        },
      ],
    },
  ],
};
