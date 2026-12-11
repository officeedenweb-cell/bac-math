"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { accessLabel, logout, useViewer } from "@/lib/auth/client";
import type { NavData } from "@/lib/data";
import { Icon } from "@/components/Icon";

type MenuItem = { href: string; label: ReactNode; badge?: string; muted?: boolean };
type Column = { title: string; items: MenuItem[] };
/** `columns`: a wide panel (the topic groups by exam part) above the ordinary `items`. */
type Menu = { id: string; label: string; href: string; items: MenuItem[]; columns?: Column[]; footer?: { href: string; label: string } };

const ROMAN = ["I", "II", "III"] as const;

function buildMenus(nav: NavData): Menu[] {
  return [
    {
      id: "probatetelek",
      label: "Próbatételek",
      href: "/probatetelek",
      items: nav.tests.map((t) => ({ href: `/probatetelek/${t.number}/teljes`, label: t.title })),
      footer: { href: "/probatetelek", label: "Összes próbatétel →" },
    },
    {
      id: "temakorok",
      label: "Témakörök",
      href: "/temakorok",
      items: [
        {
          href: "/heti-gyakorlo",
          label: (
            <>
              <span className="mr-2 inline-flex w-8 justify-center text-teal-700">
                <Icon name="pencil" size={18} />
              </span>
              Heti gyakorló – minden héten új feladatsor
            </>
          ),
        },
        {
          href: "/gyakorlas",
          label: (
            <>
              <span className="mr-2 inline-flex w-8 justify-center text-teal-700">
                <Icon name="shuffle" size={18} />
              </span>
              Vegyes gyakorlás – véletlen kérdések
            </>
          ),
        },
        {
          href: "/kvizek",
          label: (
            <>
              <span className="mr-2 inline-flex w-8 justify-center text-teal-700">
                <Icon name="check" size={18} />
              </span>
              Ellenőrző kvízek – minden témakör
            </>
          ),
        },
      ],
      columns: ([1, 2, 3] as const).map((part) => ({
        title: `${ROMAN[part - 1]}. rész`,
        items: nav.groups
          .filter((g) => g.part === part)
          .map((g) => ({
            href: `/temakorok?resz=${part}#csoport-${g.id}`,
            label: g.title,
            badge: g.count ? String(g.count) : "hamarosan",
            muted: !g.count,
          })),
      })),
      footer: { href: "/temakorok", label: "Összes témakör →" },
    },
    {
      id: "segedanyagok",
      label: "Segédanyagok",
      href: "/segedanyagok",
      items: [
        { href: "/segedanyagok#kepletgyujtemeny", label: "Képletgyűjtemény" },
        { href: "/segedanyagok#erettsegi-tetelek", label: "Korábbi érettségi tételek" },
        { href: "/kepletkartyak", label: "Képletkártyák – tanuld meg a képleteket" },
      ],
    },
  ];
}

/**
 * The current path (for highlighting the active menu) is URL data that only exists
 * at request time. Reading it inside <Suspense> keeps every page's static shell
 * prerenderable (and re-generatable after content edits); the shell shows the
 * header without the highlight, which appears as soon as the page hydrates.
 */
export function Header({ nav }: { nav: NavData }) {
  return (
    <Suspense fallback={<HeaderView nav={nav} pathname="" />}>
      <HeaderWithPath nav={nav} />
    </Suspense>
  );
}

function HeaderWithPath({ nav }: { nav: NavData }) {
  return <HeaderView nav={nav} pathname={usePathname()} />;
}

function HeaderView({ nav, pathname }: { nav: NavData; pathname: string }) {
  const viewer = useViewer();
  const user = viewer?.user;
  const staff = user?.role === "admin";
  const parent = user?.role === "parent";
  const [mobileOpen, setMobileOpen] = useState(false);
  const menus = buildMenus(nav);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="BACmath – főoldal">
          <Image src="/logo-mark.png" alt="" width={40} height={40} className="h-10 w-10" priority />
          <span className="font-display text-xl font-bold tracking-tight text-navy-800">
            BAC<span className="text-teal-600">math</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Fő navigáció">
          {menus.map((m) => (
            <Dropdown key={m.id} menu={m} active={pathname.startsWith(m.href)} />
          ))}
          <Link
            href="/csomagok"
            // From lg up only: on tablets the header has no room for it (it is in the mobile menu and the footer).
            className={`hidden rounded-lg px-3 py-2 text-sm font-semibold transition lg:inline-flex ${
              pathname.startsWith("/csomagok") ? "bg-navy-50 text-navy-800" : "text-muted hover:text-navy-800"
            }`}
          >
            Csomagok
          </Link>
        </nav>

        <div className="ml-auto hidden items-center gap-3 md:flex">
          {viewer === undefined ? null : viewer && user ? (
            <>
              {staff && (
                <Link href="/admin" className="btn-ghost" prefetch={false}>
                  Admin
                </Link>
              )}
              {parent && (
                <Link href="/gyerekeim" className="btn-ghost">
                  Gyerekeim
                </Link>
              )}
              <Link href="/fiok" className="text-right leading-tight hover:opacity-80" title="Fiókom">
                <span className="block text-sm font-semibold text-navy-800">{user.name || user.email}</span>
                <span className="block max-w-56 truncate text-xs text-muted">{accessLabel(viewer)}</span>
              </Link>
              <button type="button" onClick={logout} className="btn-ghost">
                Kilépés
              </button>
            </>
          ) : (
            <>
              <Link href="/belepes" className="btn-ghost">
                Belépés
              </Link>
              <Link href="/regisztracio" className="btn-primary px-4 py-2 text-sm">
                Regisztráció
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="ml-auto rounded-lg p-2 text-navy-800 md:hidden"
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          onClick={() => setMobileOpen((o) => !o)}
        >
          <span className="sr-only">Menü</span>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {mobileOpen && (
        <div id="mobile-menu" className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line bg-white px-4 pb-4 md:hidden">
          <nav className="divide-y divide-line" aria-label="Mobil navigáció">
            {menus.map((m) => (
              <details key={m.id} className="group py-1" open={pathname.startsWith(m.href)}>
                <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-3 font-semibold text-navy-800">
                  {m.label}
                  <Chevron className="transition group-open:rotate-180" />
                </summary>
                {m.columns?.map((c) => (
                  <div key={c.title} className="pb-1">
                    <p className="px-3 pt-2 pb-1 text-xs font-bold tracking-wide text-teal-700 uppercase">{c.title}</p>
                    <ul>
                      {c.items.map((it) => (
                        <li key={it.href}>
                          <Link
                            href={it.href}
                            onClick={() => setMobileOpen(false)}
                            className={`flex items-center rounded-lg px-3 py-2 ${it.muted ? "text-muted" : "text-ink"}`}
                          >
                            {it.label}
                            {it.badge && <Badge>{it.badge}</Badge>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <ul className="pb-2">
                  {[...m.items, ...(m.footer ? [{ href: m.footer.href, label: m.footer.label }] : [])].map((it) => (
                    <li key={it.href}>
                      <Link
                        href={it.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center rounded-lg px-3 py-2.5 ${"muted" in it && it.muted ? "text-muted" : "text-ink"}`}
                      >
                        {it.label}
                        {"badge" in it && it.badge && <Badge>{it.badge}</Badge>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
            <Link
              href="/csomagok"
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-3 font-semibold text-navy-800"
            >
              Csomagok
            </Link>
          </nav>
          <div className="mt-3">
            {viewer === undefined ? null : user ? (
              <div className="grid grid-cols-2 gap-2">
{parent && (
                  <Link href="/gyerekeim" onClick={() => setMobileOpen(false)} className="btn-primary col-span-2">Gyerekeim</Link>
                )}
                                <Link href="/fiok" onClick={() => setMobileOpen(false)} className="btn-secondary">Fiókom</Link>
                <button type="button" onClick={() => { logout(); setMobileOpen(false); }} className="btn-secondary">Kilépés</button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/belepes" onClick={() => setMobileOpen(false)} className="btn-secondary">Belépés</Link>
                <Link href="/regisztracio" onClick={() => setMobileOpen(false)} className="btn-primary">Regisztráció</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

/** Desktop dropdown: opens on click or hover, closes on Escape, outside click, or choosing an item. */
function Dropdown({ menu, active }: { menu: Menu; active: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        root.current?.querySelector<HTMLButtonElement>("button[aria-expanded]")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const enter = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const leave = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  };

  return (
    // A wide panel is positioned against the header bar (not the button), so it never runs off screen.
    <div ref={root} className={menu.columns ? "" : "relative"} onMouseEnter={enter} onMouseLeave={leave}>
      {/* The label goes to the section's overview page; the arrow (or hovering) opens the list. */}
      <div
        className={`flex items-center rounded-lg text-sm font-semibold transition ${
          active || open ? "bg-navy-50 text-navy-800" : "text-muted hover:text-navy-800"
        }`}
      >
        <Link href={menu.href} onClick={() => setOpen(false)} className="py-2 pr-1 pl-3">
          {menu.label}
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`menu-${menu.id}`}
          aria-label={`${menu.label} menü`}
          onClick={() => setOpen((o) => !o)}
          className="rounded-md py-2 pr-2.5 pl-1"
        >
          <Chevron className={`transition ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && (
        <div id={`menu-${menu.id}`} className={`absolute top-full pt-2 ${menu.columns ? "right-4 left-4 sm:right-6 sm:left-6" : "left-0"}`}>
          <div className={`rounded-2xl border border-line bg-white p-2 shadow-xl shadow-navy-900/10 ${menu.columns ? "" : "w-72"}`}>
            {menu.columns && (
              <div className="grid gap-2 border-b border-line p-2 pb-3 lg:grid-cols-3">
                {menu.columns.map((c) => (
                  <div key={c.title}>
                    <p className="px-3 pt-1 pb-1.5 text-xs font-bold tracking-wide text-teal-700 uppercase">{c.title}</p>
                    <ul>
                      {c.items.map((it) => (
                        <li key={it.href}>
                          <Link
                            href={it.href}
                            onClick={() => setOpen(false)}
                            className={`flex items-center rounded-xl px-3 py-2 text-sm transition hover:bg-navy-50 ${it.muted ? "text-muted" : "text-ink"}`}
                          >
                            {it.label}
                            {it.badge && <Badge>{it.badge}</Badge>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
            <ul className={menu.columns ? "flex flex-wrap gap-1 pt-2" : ""}>
              {menu.items.map((it) => (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center rounded-xl px-3 py-2.5 text-sm transition hover:bg-navy-50 ${it.muted ? "text-muted" : "text-ink"}`}
                  >
                    {it.label}
                    {it.badge && <Badge>{it.badge}</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
            {menu.footer && (
              <Link
                href={menu.footer.href}
                onClick={() => setOpen(false)}
                className="mt-1 block rounded-xl border-t border-line px-3 pt-3 pb-2 text-sm font-semibold text-teal-700 hover:bg-teal-50"
              >
                {menu.footer.label}
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const Badge = ({ children }: { children: ReactNode }) => (
  <span className="ml-auto rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-semibold text-muted">{children}</span>
);

const Chevron = ({ className = "" }: { className?: string }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden className={className}>
    <path d="M6 9l6 6 6-6" />
  </svg>
);
