"use client";

/**
 * Answer field for a matrix: a rows × cols grid of small inputs (the size comes
 * from the accepted answer). The value is stored as LaTeX
 * ($\begin{pmatrix}a & b\\c & d\end{pmatrix}$), which the checker and the result
 * views already understand.
 */
const toValue = (cells: string[][]) =>
  cells.every((r) => r.every((c) => !c.trim()))
    ? ""
    : `$\\begin{pmatrix}${cells.map((r) => r.map((c) => c.trim() || " ").join(" & ")).join(" \\\\ ")}\\end{pmatrix}$`;

function toCells(value: string, rows: number, cols: number): string[][] {
  const inner = /\\begin\{pmatrix\}([\s\S]*?)\\end\{pmatrix\}/.exec(value)?.[1] ?? "";
  const parsed = inner ? inner.split("\\\\").map((r) => r.split("&").map((c) => c.trim())) : [];
  return Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => parsed[i]?.[j] ?? ""));
}

export function MatrixInput({
  id,
  value,
  onChange,
  rows,
  cols,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  rows: number;
  cols: number;
  disabled?: boolean;
}) {
  const cells = toCells(value, rows, cols);
  const set = (i: number, j: number, v: string) => onChange(toValue(cells.map((r, a) => r.map((c, b) => (a === i && b === j ? v : c)))));

  return (
    <fieldset>
      <legend className="mb-1.5 block text-sm font-semibold text-navy-800">Válaszod ({rows}×{cols}-as mátrix)</legend>
      <div className="inline-flex items-stretch gap-1.5">
        <span aria-hidden className="w-2.5 rounded-l-xl border-y-2 border-l-2 border-navy-800" />
        <div className="grid gap-1.5 py-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 4.5rem))` }}>
          {cells.map((r, i) =>
            r.map((c, j) => (
              <input
                key={`${i}-${j}`}
                id={i === 0 && j === 0 ? id : undefined}
                value={c}
                onChange={(e) => set(i, j, e.target.value.replace(/[&\\$]/g, ""))}
                disabled={disabled}
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                aria-label={`${i + 1}. sor, ${j + 1}. oszlop`}
                className="input px-2 text-center font-mono text-lg"
              />
            )),
          )}
        </div>
        <span aria-hidden className="w-2.5 rounded-r-xl border-y-2 border-r-2 border-navy-800" />
      </div>
    </fieldset>
  );
}
