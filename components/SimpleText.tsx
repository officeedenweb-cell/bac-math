import type { ReactNode } from "react";

/**
 * Renders the admin's plain-text pages (Oldalszövegek → Jogi szövegek):
 * "## " line = heading, "- " lines = bullet list, blank line = new paragraph.
 */
export function SimpleText({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n\s*\n/);
  const out: ReactNode[] = [];
  blocks.forEach((block, i) => {
    const lines = block.split("\n").filter((l) => l.trim());
    let para: string[] = [];
    let list: string[] = [];
    const flush = (k: string) => {
      if (para.length) out.push(<p key={`p${k}`} className="mt-3 leading-relaxed text-ink">{para.join(" ")}</p>);
      if (list.length)
        out.push(
          <ul key={`u${k}`} className="mt-3 list-disc space-y-1 pl-6 text-ink">
            {list.map((l, j) => <li key={j}>{l}</li>)}
          </ul>,
        );
      para = [];
      list = [];
    };
    lines.forEach((line, j) => {
      const l = line.trim();
      if (l.startsWith("## ")) {
        flush(`${i}-${j}`);
        out.push(<h2 key={`h${i}-${j}`} className="mt-8 font-display text-xl font-semibold text-navy-800">{l.slice(3)}</h2>);
      } else if (l.startsWith("- ")) {
        if (para.length) flush(`${i}-${j}a`);
        list.push(l.slice(2));
      } else {
        if (list.length) flush(`${i}-${j}b`);
        para.push(l);
      }
    });
    flush(`${i}-end`);
  });
  return <div>{out}</div>;
}
