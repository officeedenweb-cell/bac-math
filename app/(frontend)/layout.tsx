import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PracticeBar, PracticeBarFallback } from "@/components/practice/PracticeBar";
import { Lexend, Source_Sans_3 } from "next/font/google";
import { Header } from "@/components/layout/Header";
import { getNavData } from "@/lib/data";
import "katex/dist/katex.min.css";
import "./globals.css";

// latin-ext is required for Hungarian letters (ő, ű).
const heading = Lexend({ variable: "--font-heading", subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"] });
const body = Source_Sans_3({ variable: "--font-body", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "BACmath – Matek érettségi felkészítő", template: "%s · BACmath" },
  description: "Online próbatételek, megoldóvideók, gyakorló feladatok és kvízek a román matematika érettségire, magyar nyelven.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hu" className={`${heading.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans text-[17px] leading-relaxed">
        <Header nav={await getNavData()} />
        {/* Weekly practice and flashcards: what students use most, on every page. */}
        <Suspense fallback={<PracticeBarFallback />}>
          <PracticeBar />
        </Suspense>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-line bg-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>© BACmath – Matematika érettségi felkészítő, Természettudományok profil</p>
            <nav className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Lábléc">
              <Link href="/probatetelek" className="hover:text-navy-800">Próbatételek</Link>
              <Link href="/temakorok" className="hover:text-navy-800">Témakörök</Link>
              <Link href="/segedanyagok" className="hover:text-navy-800">Segédanyagok</Link>
              <Link href="/kepletkartyak" className="hover:text-navy-800">Képletkártyák</Link>
              <Link href="/csomagok" className="hover:text-navy-800">Csomagok</Link>
              <Link href="/felhasznalasi-feltetelek" className="hover:text-navy-800">Feltételek</Link>
              <Link href="/adatvedelem" className="hover:text-navy-800">Adatvédelem</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
