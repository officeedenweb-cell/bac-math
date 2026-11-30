/** Admin link that opens a test on the given part's tab with that item expanded (see JumpToItem). */
export const testItemHref = (testId: number, part: number, index: number) => `/admin/collections/tests/${testId}?resz=${part}&feladat=${index + 1}`;

/** The plan asks for (at least) this many practice exercises per topic. */
export const PRACTICE_TARGET = 10;
