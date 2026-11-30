import { MathText } from "@/components/MathText";

/** Collapsible worked solution shown after evaluation (native <details>, no JS needed). */
export function SolutionReveal({ solution }: { solution?: string }) {
  if (!solution) return null;
  return (
    <details className="group mt-3 rounded-xl bg-paper px-4 py-3">
      <summary className="cursor-pointer list-none text-sm font-semibold text-teal-700 marker:hidden">
        <span className="group-open:hidden">Megoldás megtekintése ▾</span>
        <span className="hidden group-open:inline">Megoldás elrejtése ▴</span>
      </summary>
      <div className="mt-2 text-ink">
        <MathText text={solution} />
      </div>
    </details>
  );
}
