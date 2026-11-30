"use client";
import { MathText } from "@/components/MathText";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** A multiple-choice test item: the options (already shuffled) as a radio group; the value is the chosen option's text. */
export function ChoiceInput({ id, options, value, onChange }: { id: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 block text-sm font-semibold text-navy-800">Válaszd ki a helyes választ</legend>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {options.map((o, k) => {
          const selected = value === o;
          return (
            <label
              key={k}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition ${
                selected ? "border-teal-500 bg-teal-50" : "border-line bg-white hover:border-navy-200"
              }`}
            >
              <input type="radio" name={id} checked={selected} onChange={() => onChange(o)} className="sr-only" />
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-sm font-semibold ${
                  selected ? "bg-teal-600 text-white" : "bg-navy-50 text-navy-800"
                }`}
              >
                {LETTERS[k]}
              </span>
              <span className="min-w-0 text-ink">
                <MathText text={o} />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
