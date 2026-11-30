/**
 * A test item's own solution video in the evaluation: collapsed until opened, and
 * the file is only fetched once the student presses play (preload="none").
 */
export function VideoReveal({ id, src }: { id: string; src: string }) {
  return (
    <details id={id} className="group mt-3 scroll-mt-24 rounded-xl bg-paper px-4 py-3">
      <summary className="cursor-pointer list-none text-sm font-semibold text-teal-700 marker:hidden">
        <span className="group-open:hidden">▶ Megoldóvideó megtekintése ▾</span>
        <span className="hidden group-open:inline">Megoldóvideó elrejtése ▴</span>
      </summary>
      <video controls preload="none" className="mt-3 aspect-video w-full rounded-lg bg-navy-900" src={src}>
        A böngésződ nem tudja lejátszani a videót.
      </video>
    </details>
  );
}

/** Opens a VideoReveal (by its id) and scrolls to it. */
export function openVideo(id: string) {
  const el = document.getElementById(id);
  if (el instanceof HTMLDetailsElement) {
    el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}
