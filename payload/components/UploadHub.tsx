import Link from "next/link";
import type { AdminViewServerProps } from "payload";
import { AdminPage } from "./AdminPage";
import { ImportClient } from "./ImportClient";
import { UploadWizard } from "./UploadWizard";

const WIZARDS = ["kviz", "gyakorlo", "teszt"] as const;

const CHOICES: { href: string; title: string; text: string; icon: string }[] = [
  { href: "/admin/feltoltes?mit=kviz", title: "Kvíz", text: "Feleletválasztós ellenőrző kérdések egy témakörhöz.", icon: "✓" },
  { href: "/admin/feltoltes?mit=gyakorlo", title: "Gyakorló feladatsor", text: "Feladatok megoldással, képlettel egy témakörhöz.", icon: "✎" },
  { href: "/admin/feltoltes?mit=teszt", title: "Próbatétel (egy része)", text: "Az I., II. vagy III. rész feladatai, elfogadott válaszokkal.", icon: "▤" },
  { href: "/admin/megoldovideok", title: "Videók", text: "A témakörök videói és a próbatétel-feladatok megoldóvideói.", icon: "▶" },
  { href: "/admin/collections/resources/create", title: "Segédanyag (PDF)", text: "Képletgyűjtemény vagy korábbi érettségi tétel.", icon: "▣" },
  { href: "/admin/collections/topics/create", title: "Új témakör", text: "Kézzel – vagy egy kvíz / gyakorló sablonnal a nevével.", icon: "＋" },
  { href: "/admin/collections/groups/create", title: "Diákok hozzáadása", text: "E-mail címek listája – mindenki linket kap a jelszavához.", icon: "☺" },
];

/** /admin/feltoltes – "what do you want to add?" + the step-by-step wizard (?mit=kviz|gyakorlo|teszt). */
export function UploadHubView(props: AdminViewServerProps) {
  const mit = String(props.searchParams?.mit ?? "");
  const kind = (WIZARDS as readonly string[]).includes(mit) ? (mit as (typeof WIZARDS)[number]) : null;

  if (kind) {
    return (
      <AdminPage props={props} title="Feltöltés">
        <UploadWizard kind={kind} />
      </AdminPage>
    );
  }
  if (mit === "barmi") {
    return (
      <AdminPage props={props} title="Bármilyen sablon feltöltése" lead="A típust (kvíz, gyakorló, próbatétel) a rendszer a fájlból ismeri fel.">
        <Link href="/admin/feltoltes" className="bm-back">
          ← Vissza
        </Link>
        <ImportClient />
      </AdminPage>
    );
  }
  return (
    <AdminPage props={props} title="Mit szeretnél feltölteni?" lead="Válaszd ki, és lépésről lépésre végigvezetünk.">
      <ul className="bm-choices">
        {CHOICES.map((c) => (
          <li key={c.href}>
            <Link href={c.href} className="bm-choice">
              <span className="bm-choice__icon" aria-hidden>
                {c.icon}
              </span>
              <span>
                <span className="bm-choice__title">{c.title}</span>
                <span className="bm-choice__text">{c.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="bm-muted bm-small">
        Van már egy kitöltött sablonod, de nem tudod, melyik? <Link href="/admin/feltoltes?mit=barmi">Töltsd fel itt</Link> – a típusát a
        rendszer felismeri.
      </p>
    </AdminPage>
  );
}
