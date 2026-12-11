"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";

export function PracticeBarView({ weekly, hasDecks }: { weekly: { title: string; label: string } | null; hasDecks: boolean }) {
  const path = usePathname();
  return (
    <div className="bg-navy-800 text-white">
      <div className="mx-auto flex h-11 max-w-6xl items-center gap-2 px-4 text-sm whitespace-nowrap sm:gap-4 sm:px-6">
        <span className="hidden font-semibold text-gold-400 lg:inline">Gyakorolj minden nap:</span>
        {weekly && (
          <BarLink href="/heti-gyakorlo" active={path.startsWith("/heti-gyakorlo")} icon="pencil">
            <span className="font-semibold">
              <span className="sm:hidden">Heti gyakorló</span>
              <span className="hidden sm:inline">E heti gyakorló</span>
            </span>
            <span className="hidden truncate text-navy-100 md:inline">· {weekly.title}</span>
          </BarLink>
        )}
        {hasDecks && (
          <BarLink href="/kepletkartyak" active={path.startsWith("/kepletkartyak")} icon="formula">
            <span className="font-semibold">Képletkártyák</span>
            <span className="hidden truncate text-navy-100 sm:inline">· tanuld meg játékosan</span>
          </BarLink>
        )}
      </div>
    </div>
  );
}

function BarLink({ href, active, icon, children }: { href: string; active: boolean; icon: "pencil" | "formula"; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1 transition sm:flex-none sm:justify-start ${
        active ? "bg-gold-400 text-navy-900 [&_span]:text-navy-900" : "bg-white/10 hover:bg-white/20"
      }`}
    >
      <Icon name={icon} size={16} className="shrink-0" />
      <span className="inline-flex min-w-0 items-center gap-1">{children}</span>
      <span aria-hidden>→</span>
    </Link>
  );
}
