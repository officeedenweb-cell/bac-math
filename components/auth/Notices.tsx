"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function LoginNotice() {
  const pathname = usePathname();
  const back = `?vissza=${encodeURIComponent(pathname)}`;
  return (
    <Notice
      title="Jelentkezz be a folytatáshoz"
      text="A próbatételek, témakörök és kvízek ingyenes regisztráció után érhetők el. Ha a tanárodtól kaptál belépési adatokat e-mailben, azokkal lépj be."
      actions={
        <>
          <Link href={`/belepes${back}`} className="btn-primary">
            Belépés
          </Link>
          <Link href={`/regisztracio${back}`} className="btn-secondary">
            Ingyenes regisztráció
          </Link>
        </>
      }
    />
  );
}

export function LockedNotice() {
  return (
    <Notice
      title="Ehhez a tartalomhoz még nincs hozzáférésed"
      text="Ezt az anyagot a teljes csomag vagy a tanárod által adott hozzáférés nyitja meg. Ha a tanárod felvett egy csoportba, lépj be azzal az e-mail címmel, amelyre a meghívót kaptad."
      actions={
        <>
          <Link href="/csomagok" className="btn-primary">
            Csomagok
          </Link>
          <Link href="/probatetelek" className="btn-secondary">
            Vissza a próbatételekhez
          </Link>
          <Link href="/fiok" className="btn-ghost">
            Fiókom
          </Link>
        </>
      }
    />
  );
}

function Notice({ title, text, actions }: { title: string; text: string; actions: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-8 text-center shadow-sm">
      <h2 className="font-display text-xl font-semibold text-navy-800">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{text}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>
    </div>
  );
}
