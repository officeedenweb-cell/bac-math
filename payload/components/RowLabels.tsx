"use client";
import { useRowLabel } from "@payloadcms/ui";
import { plainExcerpt } from "./excerpt";

type TestItemRow = { label?: string; prompt?: string; answers?: string };

/** "3. · Számítsd ki a 4x−3·2x+2=0 egyenlet… → 1" */
export function TestItemLabel() {
  const { data, rowNumber } = useRowLabel<TestItemRow>();
  const label = data?.label?.trim() || String((rowNumber ?? 0) + 1);
  const firstAnswer = String(data?.answers ?? "").split("\n").find((l) => l.trim());
  return (
    <span className="bm-row-label">
      <b>{/\d$/.test(label) ? `${label}.` : label}</b> {plainExcerpt(data?.prompt) || <i>(üres feladat)</i>}
      {firstAnswer && <span className="bm-row-label__answer">→ {plainExcerpt(firstAnswer, 24)}</span>}
    </span>
  );
}

type QuizRow = { prompt?: string; correct?: string };

/** "4. · a1=5, a3=−4, r=? → −9/2" */
export function QuizQuestionLabel() {
  const { data, rowNumber } = useRowLabel<QuizRow>();
  return (
    <span className="bm-row-label">
      <b>{(rowNumber ?? 0) + 1}.</b> {plainExcerpt(data?.prompt) || <i>(üres kérdés)</i>}
      {data?.correct && <span className="bm-row-label__answer">→ {plainExcerpt(data.correct, 24)}</span>}
    </span>
  );
}

type PracticeRow = { prompt?: string; answer?: string };

export function PracticeItemLabel() {
  const { data, rowNumber } = useRowLabel<PracticeRow>();
  return (
    <span className="bm-row-label">
      <b>{(rowNumber ?? 0) + 1}.</b> {plainExcerpt(data?.prompt) || <i>(üres feladat)</i>}
      {data?.answer ? (
        <span className="bm-row-label__answer">→ {plainExcerpt(data.answer, 24)}</span>
      ) : (
        <span className="bm-row-label__missing">nincs válasz</span>
      )}
    </span>
  );
}

type FlashcardRow = { front?: string; back?: string };

/** "3. A másodfokú egyenlet megoldóképlete → x₁,₂ = …" */
export function FlashcardLabel() {
  const { data, rowNumber } = useRowLabel<FlashcardRow>();
  return (
    <span className="bm-row-label">
      <b>{(rowNumber ?? 0) + 1}.</b> {plainExcerpt(data?.front) || <i>(üres kártya)</i>}
      {data?.back ? (
        <span className="bm-row-label__answer">→ {plainExcerpt(data.back, 28)}</span>
      ) : (
        <span className="bm-row-label__missing">nincs hátoldal</span>
      )}
    </span>
  );
}

/** "I/3. ✓ „-35”" – one answered item of a saved result. */
/** Array rows with a "title" field (home page cards, steps): show the title. */
export function TitleRowLabel() {
  const { data, rowNumber } = useRowLabel<{ title?: string }>();
  return (
    <span className="bm-row-label">
      <b>{(rowNumber ?? 0) + 1}.</b> {data?.title || <i>(üres)</i>}
    </span>
  );
}
