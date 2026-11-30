"use client";
import { Lexend, Source_Sans_3 } from "next/font/google";
import type { ReactNode } from "react";

// The site's typefaces, self-hosted by next/font (latin-ext for ő, ű).
const heading = Lexend({ subsets: ["latin", "latin-ext"], weight: ["500", "600", "700"], display: "swap" });
const body = Source_Sans_3({ subsets: ["latin", "latin-ext"], display: "swap" });

/** Admin provider: points Payload's font variables at the site's fonts (also inside drawers and modals). */
export function AdminFonts({ children }: { children?: ReactNode }) {
  return (
    <>
      <style>{`:root{--font-body:${body.style.fontFamily},-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;--bm-font-heading:${heading.style.fontFamily},var(--font-body);}`}</style>
      {children}
    </>
  );
}
