import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  lead,
  back,
  flush,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  back?: { href: string; label: string };
  /** No bottom border/padding: a tab bar follows directly below. */
  flush?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`bg-white ${flush ? "" : "border-b border-line"}`}>
      <div className={`mx-auto max-w-6xl px-4 pt-8 sm:px-6 ${flush ? "pb-5" : "pb-8"}`}>
        {back && (
          <Link href={back.href} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline">
            <span aria-hidden>←</span> {back.label}
          </Link>
        )}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-navy-800 sm:text-4xl">{title}</h1>
        {lead && <p className="mt-3 max-w-2xl text-lg text-muted">{lead}</p>}
        {children}
      </div>
    </div>
  );
}

export const Container = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`mx-auto max-w-6xl px-4 py-8 sm:px-6 ${className}`}>{children}</div>
);
