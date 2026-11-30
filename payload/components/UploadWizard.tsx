"use client";
import Link from "next/link";
import { useState } from "react";
import type { CommitResult } from "@/lib/import/docx-import";
import { ImportClient, type TemplateKind } from "./ImportClient";

const KINDS: Record<
  TemplateKind,
  { title: string; file: string; what: string; fill: string[]; next: (d: CommitResult) => { href: string; label: string; primary?: boolean }[] }
> = {
  kviz: {
    title: "Új kvíz",
    file: "Kviz",
    what: "Feleletválasztós ellenőrző kvíz egy témakörhöz: kérdésenként 1 helyes és 3 rossz válasz.",
    fill: [
      "Témakör: a meglévő témakör kódja (pl. 1.5) – vagy hagyd üresen, és írd be az új témakör nevét a „Témakör neve” sorba.",
      "Cím: ezt látja a diák. Ugyanazzal a címmel újra feltöltve a kvíz frissül.",
      "Minden kérdés egy sor: feladat, helyes válasz, 3 rossz válasz, és ha szeretnéd, megoldás.",
      "Képleteket Word-egyenletként írj (Beszúrás → Egyenlet, vagy Alt + =).",
    ],
    next: (d) => [
      { href: d.siteHref, label: "Megnézem a weboldalon ↗", primary: true },
      { href: `/admin/collections/quizzes/${d.id}`, label: "Javítás az adminban" },
    ],
  },
  gyakorlo: {
    title: "Új gyakorló feladatsor",
    file: "Gyakorlo",
    what: "Gyakorló feladatok egy témakörhöz – a válasz és a megoldás a diáknak kattintásra nyílik.",
    fill: [
      "Témakör: a meglévő témakör kódja – vagy új témakörnél a „Témakör neve” sor.",
      "Cím: ezt látja a diák. Ugyanazzal a címmel újra feltöltve a feladatsor frissül.",
      "Képlet (nem kötelező): a témakör fő képlete, a témakör oldalának tetején jelenik meg.",
      "Feladatonként egy sor: feladat, válasz, megoldás. A válasz és a megoldás elhagyható.",
    ],
    next: (d) => [
      { href: d.siteHref, label: "Megnézem a weboldalon ↗", primary: true },
      { href: `/admin/collections/practice-sets/${d.id}`, label: "Javítás az adminban" },
    ],
  },
  teszt: {
    title: "Próbatétel egy része",
    file: "Teszt",
    what: "Egy próbatétel I., II. vagy III. része. A diák beírja a választ, a végén kapja meg az eredményt.",
    fill: [
      "Teszt száma: hányadik próbatétel (1, 2, 3 …). Ha még nincs ilyen, létrejön.",
      "Rész: I, II vagy III. Egy fájl egy részt tölt fel – a többi részt nem írja felül.",
      "Feladatonként egy sor: sorszám, feladat, témakör kódja, helyes válasz(ok) – több elfogadott alak külön sorba.",
      "A választ számként írd (pl. -35, 2/45, 3√3) vagy „Igazold” feladatnál egyenlőségként (AB = BC = 10).",
    ],
    next: (d) => [
      { href: `/admin/megoldovideok?teszt=${d.testNumber}`, label: "Megoldóvideók csatolása a feladatokhoz", primary: true },
      { href: d.siteHref, label: "Megnézem a weboldalon ↗" },
      { href: `/admin/collections/tests/${d.id}`, label: "Javítás az adminban" },
    ],
  },
};

const STEPS = ["Sablon letöltése", "Kitöltés Wordben", "Feltöltés és ellenőrzés", "Kész"];

/** Step-by-step upload of one kind of content: template → fill in → upload + preview → next steps. */
export function UploadWizard({ kind }: { kind: TemplateKind }) {
  const k = KINDS[kind];
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<CommitResult | null>(null);

  return (
    <div className="bm-wizard">
      <Link href="/admin/feltoltes" className="bm-back">
        ← Vissza: mit szeretnél feltölteni?
      </Link>
      <h2 className="bm-wizard__title">{k.title}</h2>
      <p className="bm-lead">{k.what}</p>

      <ol className="bm-steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? "is-current" : i < step ? "is-done" : ""}>
            <span className="bm-steps__num">{i < step ? "✓" : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="bm-step">
          <h3>1. Töltsd le a sablont</h3>
          <p>
            A sablon egy Word dokumentum, amelyben sárga cellák jelzik, mit kell kitölteni. A kitöltött példa megmutatja, hogyan néz
            ki egy kész fájl.
          </p>
          <div className="bm-actions">
            <a className="btn btn--style-primary btn--size-medium" href={`/api/import/template/BACmath_${k.file}_sablon.docx`} download>
              Üres sablon letöltése
            </a>
            {k.file === "Teszt" ? (
              // One example per part: part I (typed answers), II (matrix, shared intro), III (functions, + C, a proof).
              (["", "_II", "_III"] as const).map((suffix, n) => (
                <a key={suffix} className="btn btn--style-secondary btn--size-medium" href={`/api/import/template/BACmath_Teszt_pelda${suffix}.docx`} download>
                  Példa: {"I".repeat(n + 1)}. rész
                </a>
              ))
            ) : (
              <a className="btn btn--style-secondary btn--size-medium" href={`/api/import/template/BACmath_${k.file}_pelda.docx`} download>
                Kitöltött példa
              </a>
            )}
            <a className="btn btn--style-secondary btn--size-medium" href="/api/import/template/BACmath_Kepletiras_puska.docx" download>
              Képletírási puska (nyomtatható)
            </a>
          </div>
          <p className="bm-muted">
            Képleteket (gyök, kitevő, tört, f∘g, ℝ …) a Word egyenletszerkesztőjével írsz – a puska megmutatja, mit kell beírni. Ugyanez a
            táblázat minden sablon végén is megvan.
          </p>
          <div className="bm-actions bm-step__nav">
            <button type="button" className="btn btn--style-secondary btn--size-medium" onClick={() => setStep(1)}>
              Tovább →
            </button>
            <button type="button" className="bm-link" onClick={() => setStep(2)}>
              Már kitöltöttem, egyből feltöltöm
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="bm-step">
          <h3>2. Töltsd ki Wordben</h3>
          <ul className="bm-checklist">
            {k.fill.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <p className="bm-muted">Az útmutató szövegek bent maradhatnak a fájlban, a rendszer figyelmen kívül hagyja őket.</p>
          <div className="bm-actions bm-step__nav">
            <button type="button" className="btn btn--style-secondary btn--size-medium" onClick={() => setStep(0)}>
              ← Vissza
            </button>
            <button type="button" className="btn btn--style-primary btn--size-medium" onClick={() => setStep(2)}>
              Kész a fájl, feltöltöm →
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="bm-step">
          <h3>3. Töltsd fel és ellenőrizd</h3>
          <p>
            Feltöltés után megmutatjuk, mi lesz belőle. Ha valami hibás, sorszámmal jelezzük – javítsd a Word fájlban, és töltsd fel
            újra. Amíg nem kattintasz az <b>Importálás</b> gombra, semmi nem változik.
          </p>
          <ImportClient
            expect={kind}
            showTemplates={false}
            onDone={(d) => {
              setDone(d);
              setStep(3);
              window.scrollTo({ top: 0 });
            }}
          />
          <div className="bm-actions bm-step__nav">
            <button type="button" className="btn btn--style-secondary btn--size-medium" onClick={() => setStep(1)}>
              ← Vissza
            </button>
          </div>
        </div>
      )}

      {step === 3 && done && (
        <div className="bm-step bm-step--done">
          <h3>✓ Kész – {done.created ? "az új anyag elmentve" : "a meglévő anyag frissítve"}</h3>
          <p>A weboldalon azonnal megjelenik. Mi legyen a következő?</p>
          <div className="bm-actions">
            {k.next(done).map((n) =>
              n.href.startsWith("/admin") ? (
                <Link key={n.href} href={n.href} className={`btn btn--size-medium ${n.primary ? "btn--style-primary" : "btn--style-secondary"}`}>
                  {n.label}
                </Link>
              ) : (
                <a
                  key={n.href}
                  href={n.href}
                  target="_blank"
                  rel="noreferrer"
                  className={`btn btn--size-medium ${n.primary ? "btn--style-primary" : "btn--style-secondary"}`}
                >
                  {n.label}
                </a>
              ),
            )}
            <button
              type="button"
              className="btn btn--style-secondary btn--size-medium"
              onClick={() => {
                setDone(null);
                setStep(2);
              }}
            >
              Újabb {k.title.toLowerCase().replace(/^új /, "")} feltöltése
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
