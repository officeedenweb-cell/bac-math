"use client";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

/**
 * Invisible helper on the test edit page. Links like
 * /admin/collections/tests/1?resz=2&feladat=3 open the "II. rész" tab, expand
 * its 3rd item, scroll to it and highlight it for a moment, so the teacher
 * lands right on the task instead of searching for it.
 */
export function JumpToItem() {
  const params = useSearchParams();
  const part = Number(params.get("resz"));
  const item = Number(params.get("feladat"));

  useEffect(() => {
    if (!part || !item) return;
    let tries = 0;
    let tabClicked = false;
    const timer = setInterval(() => {
      if (++tries > 50) return clearInterval(timer);
      if (!tabClicked) {
        const tabs = document.querySelectorAll<HTMLButtonElement>(".tabs-field__tab-button");
        if (tabs.length < part) return;
        tabs[part - 1].click();
        tabClicked = true;
      }
      const row = document.getElementById(`part${part}-items-row-${item - 1}`);
      if (!row) return;
      clearInterval(timer);
      const toggle = row.querySelector<HTMLButtonElement>(".collapsible__toggle--collapsed");
      toggle?.click();
      setTimeout(() => {
        row.scrollIntoView({ behavior: "smooth", block: "start" });
        row.classList.add("bm-jump-target");
        setTimeout(() => row.classList.remove("bm-jump-target"), 2500);
      }, 150);
    }, 100);
    return () => clearInterval(timer);
  }, [part, item]);

  return null;
}
