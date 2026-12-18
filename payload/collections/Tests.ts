import type { ArrayField, CollectionBeforeChangeHook, CollectionConfig } from "payload";
import { parseAnswer } from "../../lib/answers/check";
import { EXAM_PARTS, partLabel, type ExamPart } from "../../lib/content/types";
import { staffOnlyContent } from "../access";
import { accessField } from "../fields/access";
import { helpPanel } from "../fields/help";
import { mathField } from "../fields/math";
import { deleteGuard, usedBy } from "../hooks/delete-guard";
import { revalidateHooks } from "../hooks/revalidate";

/** Accepted answers: one per line. Each line must be machine-checkable (same parser as the student-side checker). Not needed for a proof. */
const validateAnswers = (value: string | null | undefined, { siblingData }: { siblingData?: { kind?: string } }) => {
  if (siblingData?.kind && siblingData.kind !== "answer") return true;
  const lines = String(value ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return "Adj meg legalább egy helyes választ (vagy válaszd a „Levezetés” típust).";
  const bad = lines.filter((l) => !parseAnswer(l));
  return bad.length
    ? `Nem ellenőrizhető: ${bad.join(" | ")}. Mértékegység és szöveg nélkül írd be (pl. 15, nem „15 cm²”). A használható alakokat a ⓘ Súgó mutatja. Ha a feladat bizonyítás („Igazold, hogy…”), válaszd a „Levezetés” típust.`
    : true;
};

const PART_HINT: Record<ExamPart, string> = {
  1: "Az érettségi I. része: 6 rövid feladat.",
  2: "Az érettségi II. része.",
  3: "Az érettségi III. része.",
};

function itemsField(): ArrayField {
  return {
    name: "items",
    label: "Feladatok",
    labels: { singular: "Feladat", plural: "Feladatok" },
    type: "array",
    admin: {
      initCollapsed: true,
      components: { RowLabel: "/payload/components/RowLabels#TestItemLabel" },
    },
    fields: [
      {
        type: "row",
        fields: [
          {
            name: "label",
            label: "Jelölés",
            type: "text",
            admin: { width: "20%", placeholder: "pl. 3 vagy 2. a)", description: "Üresen: sorszám." },
          },
          {
            name: "topic",
            label: "Témakör",
            type: "relationship",
            relationTo: "topics",
            required: true,
            admin: { width: "80%", description: "Bármelyik témakör választható. Hibás válasz után ide küldjük gyakorolni." },
          },
        ],
      },
      mathField("intro", "Közös bevezető (nem kötelező)", {
        rows: 2,
        description:
          "A II–III. részben az a), b), c) alfeladatok közös szövege (pl. „Adott az A(x) mátrix…”). Csak az a) feladatnál töltsd ki – a diák egyszer, az alfeladatok fölött látja.",
      }),
      mathField("prompt", "Feladat", { required: true, rows: 3, description: false }),
      mathField("hint", "Megjegyzés a diáknak (nem kötelező)", { rows: 1, description: "Ha szeretnél valamit üzenni a diáknak ennél a feladatnál (pl. „Figyelj az értelmezési tartományra!”). A feladat alatt jelenik meg." }),
      {
        name: "kind",
        label: "Hogyan válaszol a diák?",
        type: "radio",
        defaultValue: "choice",
        options: [
          { label: "Feleletválasztós (A–D)", value: "choice" },
          { label: "Beírja a végeredményt (a gép ellenőrzi)", value: "answer" },
          { label: "Levezetés – ha nincs végeredmény, pl. „Igazold, hogy…” (a diák leírja, majd a megoldással összeveti)", value: "proof" },
        ],
        admin: { layout: "horizontal" },
      },
      mathField("answers", "Elfogadott helyes válaszok – soronként egy", {
        rows: 2,
        compact: true,
        description:
          "Bármilyen alakban megadhatod: szám, megoldáshalmaz, kifejezés, primitív függvény, egyenlőtlenség, intervallum, pont, vektor, egyenes egyenlete, mátrix. Az egyenértékű alakokat (√27 = 3√3, 3 + 4x) magától is elfogadja.",
        validate: validateAnswers as never,
        condition: (_data, sibling) => sibling?.kind === "answer",
      }),
      // Multiple choice: the right answer and three wrong ones; the student sees them in a new order every time.
      mathField("correct", "Helyes válasz", {
        rows: 1,
        compact: true,
        description: false,
        condition: (_data, sibling) => (sibling?.kind ?? "choice") === "choice",
        validate: ((value: string | null | undefined, { siblingData }: { siblingData?: { kind?: string } }) =>
          (siblingData?.kind ?? "choice") === "choice" && !String(value ?? "").trim() ? "Add meg a helyes választ." : true) as never,
      }),
      {
        type: "row",
        admin: { condition: (_data, sibling) => (sibling?.kind ?? "choice") === "choice" },
        fields: ([1, 2, 3] as const).map((n) =>
          mathField(`wrong${n}`, `Rossz válasz ${n}`, {
            rows: 1,
            width: "33%",
            compact: true,
            description: false,
            validate: ((value: string | null | undefined, { siblingData }: { siblingData?: { kind?: string } }) =>
              (siblingData?.kind ?? "choice") === "choice" && !String(value ?? "").trim() ? "Feleletválasztósnál 3 rossz válasz kell." : true) as never,
          }),
        ),
      },
      mathField("solution", "Megoldás (levezetésnél kötelező – ezzel veti össze a diák a sajátját)", {
        rows: 3,
        description: false,
        validate: ((value: string | null | undefined, { siblingData }: { siblingData?: { kind?: string } }) =>
          siblingData?.kind === "proof" && !String(value ?? "").trim() ? "Levezetésnél add meg a megoldást – a diák ezzel veti össze a sajátját." : true) as never,
      }),
      {
        name: "video",
        label: "Megoldóvideó (.mp4, nem kötelező)",
        type: "upload",
        relationTo: "media",
        filterOptions: { mimeType: { contains: "video" } },
        admin: {
          description:
            "A fájl neve .mp4-re végződjön (pl. „1.1 video.mp4”, ne „… másolata”). iPhone/iPad-felvételnél exportáld „Leginkább kompatibilis” (H.264) formátumban, hogy minden böngésző lejátssza.",
        },
      },
      {
        name: "note",
        label: "Megjegyzés magamnak (a diák nem látja)",
        type: "textarea",
        admin: {
          rows: 2,
          description: "Ha ide írsz valamit (pl. „át kell fogalmazni”), a Kezdőlap teendői között megjelenik. Ha kész vagy, töröld ki.",
        },
      },
    ],
  };
}

/** Item labels default to their position ("1", "2", …) so students always see a number. */
const defaultLabels: CollectionBeforeChangeHook = ({ data }) => {
  for (const p of EXAM_PARTS) {
    const items = data?.[`part${p}`]?.items as { label?: string | null }[] | undefined;
    items?.forEach((it, i) => {
      if (!it.label?.trim()) it.label = String(i + 1);
    });
  }
  return data;
};

/** Próbatételek: a full mock exam with parts I, II, III; the student types the answers. */
export const Tests: CollectionConfig = {
  slug: "tests",
  labels: { singular: "Próbatétel", plural: "Próbatételek" },
  admin: {
    useAsTitle: "title",
    defaultColumns: ["number", "title", "access", "updatedAt"],
    group: "Tartalom",
    description: "Teljes próbatételek – részenként (I., II., III.) töltheted fel vagy szerkesztheted.",
  },
  defaultSort: "number",
  access: staffOnlyContent,
  hooks: {
    ...revalidateHooks,
    beforeChange: [defaultLabels],
    beforeDelete: [
      deleteGuard("A próbatétel", "Vedd ki a csoport kiválasztott próbatételei közül, utána törölheted.", [
        usedBy("csoport", "groups", (id) => ({ tests: { equals: id } }), (d) => String(d.name ?? d.id)),
      ]),
    ],
  },
  fields: [
    helpPanel("help", [
      "Egy próbatétel = egy teljes érettségi tétel. A részeket (I., II., III.) a lenti fülekre kattintva éred el; amelyik rész még üres, azt a diák „hamarosan” jelzéssel látja.",
      "A diák egy rész összes feladatát egy lapon látja, a választ maga írja be, és csak a végén kap kiértékelést (pontszám, helyes válaszok, megoldás).",
      "Témakör: ha a diák egy feladatot elront, a kiértékelésnél ennek a témakörnek a videójához, gyakorló feladataihoz és kvízéhez küldjük.",
      "Feleletválasztós feladat (alapértelmezett): egy helyes és három rossz válasz – a diák minden indításkor más sorrendben látja őket.",
      "Beírós feladat: soronként egy elfogadott alak – szám, megoldáshalmaz, kifejezés, primitív + C, egyenlőtlenség, intervallum, pont, vektor, egyenes, mátrix. A gép minden egyenértékű alakot elfogad.",
      "Ha a feladatnak nincs végeredménye (pl. „Igazold, hogy…”), válaszd a „Levezetés” típust: a diák leírja a levezetését, összeveti a te megoldásoddal, és bejelöli, sikerült-e. Az Eredményeknél látod a levezetést, és felülbírálhatod.",
      "Megjegyzés a diáknak: ha szeretnél valamit üzenni a diáknak egy feladatnál, a feladat alatt jelenik meg.",
      "Jelölés: amit a diák a feladat számaként lát (pl. 3 vagy 2. a)). Üresen hagyva a sorszám kerül bele. A sorrendet a feladatok húzásával (⋮⋮) változtathatod.",
      "Megoldás és megoldóvideó: a kiértékelés után a diák közvetlenül a feladat alatt nézheti meg. Ha nincs, nem jelenik meg semmi.",
      "Egy részt Word sablonból is feltölthetsz (bal menü: Feltöltés → Próbatétel) – a többi részt ez nem írja felül.",
    ]),
    // Links from the admin pages (?resz=1&feladat=3) open that item directly.
    { name: "jumpToItem", type: "ui", admin: { components: { Field: "/payload/components/JumpToItem#JumpToItem" } } },
    {
      type: "row",
      fields: [
        {
          name: "number",
          label: "Próbatétel száma",
          type: "number",
          required: true,
          unique: true,
          min: 1,
          admin: { width: "25%", description: "Ennyiedik fülön látja a diák." },
        },
        { name: "title", label: "Cím", type: "text", required: true, admin: { width: "75%", description: "pl. 1. próbatétel" } },
      ],
    },
    accessField,
    {
      name: "guestTrial",
      label: "Az I. rész bejelentkezés nélkül is kipróbálható",
      type: "checkbox",
      defaultValue: false,
      admin: {
        position: "sidebar",
        description: "Kipróbálásra: a látogató regisztráció nélkül megoldhatja az I. részt, a végén regisztrációt ajánlunk neki.",
      },
    },
    {
      type: "tabs",
      tabs: EXAM_PARTS.map((p) => ({
        name: `part${p}`,
        label: partLabel(p),
        description: PART_HINT[p],
        fields: [itemsField()],
      })),
    },
  ],
};
