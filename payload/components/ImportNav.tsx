"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Kezdőlap", icon: "⌂", exact: true },
  { href: "/admin/feltoltes", label: "Feltöltés", icon: "⬆" },
  { href: "/admin/megoldovideok", label: "Videók", icon: "▶" },
  { href: "/admin/temakorok-attekintes", label: "Témakörök áttekintése", icon: "▦" },
];

/** Top of the sidebar: the teacher's everyday tasks, before the collection lists. */
export function QuickNavLinks() {
  const path = usePathname();
  return (
    <div className="bm-quicknav">
      {LINKS.map((l) => {
        const active = l.exact ? path === l.href : path.startsWith(l.href) || (l.href === "/admin/feltoltes" && path === "/admin/import");
        return (
          <Link key={l.href} href={l.href} className={`bm-nav-link ${active ? "is-active" : ""}`}>
            <span aria-hidden className="bm-nav-link__icon">
              {l.icon}
            </span>
            {l.label}
          </Link>
        );
      })}
    </div>
  );
}
