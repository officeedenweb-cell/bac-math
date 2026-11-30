/**
 * Stable ids of test items and quiz questions as the student site sees them.
 * Shared by the content snapshot (lib/data) and result saving (lib/results), so a
 * submitted answer can always be matched back to its item.
 */

/** "teszt-1-2-<row id>": test 1, part II, that row of the items array. */
export const testItemId = (testNumber: number, part: number, rowId: string | null | undefined, index: number) =>
  `teszt-${testNumber}-${part}-${rowId ?? index}`;

/** The question's array row id (falls back to "<quiz id>-<index>"). */
export const quizQuestionId = (quizId: string | number, rowId: string | null | undefined, index: number) =>
  rowId ?? `${quizId}-${index}`;
