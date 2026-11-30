/**
 * BACmath content model (Phase 1).
 *
 * These types map 1:1 to future Payload collections
 * (topics, quizzes, practice-sets, tests, resources, users, groups).
 * Pages read data only through `lib/data`, so swapping mock JSON for Payload
 * does not touch the UI.
 */

/**
 * Text with embedded math: `$...$` inline, `$$...$$` display LaTeX.
 * Rendered with KaTeX. The docx importer converts Word (OMML) equations to this.
 */
export type RichText = string;

/** Who can see a piece of content. Set per item by the admin. */
export type Access = "free" | "premium";

/** A big category of the exam (e.g. "Mátrixok és determinánsok") in one part; topics are sorted into it. */
export interface TopicGroup {
  /** URL slug. */
  id: string;
  title: string;
  part: 1 | 2 | 3;
}

/**
 * A topic. `code` is only its internal identifier ("1.5", used by the admin and the docx
 * templates) – students never see it; they see the part, the group and the topic's number in it.
 */
export interface Topic {
  id: string;
  code: string;
  /** The exam part, from the topic's group (none while the topic is not sorted into a group). */
  part?: number;
  /** The group (big category) it belongs to. */
  groupId?: string;
  groupTitle?: string;
  /** Its number inside the group, 1…n (or among the ungrouped topics). Set by the data layer. */
  number?: number;
  /** Only in the old seed data (data/topics.json). */
  position?: number;
  title: string;
  /** Short formula summary shown at the top of the topic, e.g. a_n = a_1 + (n-1)r. */
  summary?: RichText;
  access: Access;
  /** The topic's own explainer video (one per topic). */
  videoUrl?: string;
}

/** Multiple-choice question: 1 correct + 3 distractors. The client shuffles the order. */
export interface MCQuestion {
  id: string;
  prompt: RichText;
  correct: RichText;
  distractors: RichText[];
  solution?: RichText;
  /** The teacher's note to the student about this question. */
  hint?: RichText;
}

/** One check quiz per topic. */
export interface Quiz {
  id: string;
  topicId: string;
  title: string;
  questions: MCQuestion[];
  access: Access;
}

/** Practice exercise: shown in a list, answer/solution revealed on click. */
export interface PracticeItem {
  id: string;
  prompt: RichText;
  answer?: RichText;
  solution?: RichText;
  /** The teacher's note to the student about this exercise. */
  hint?: RichText;
}

export interface PracticeSet {
  id: string;
  topicId: string;
  title: string;
  intro?: RichText;
  items: PracticeItem[];
  access: Access;
}

/** Where a topic sits, for students: "II. rész · Mátrixok és determinánsok" (no internal code). */
export const topicPlace = (t: { part?: number; groupTitle?: string }) =>
  t.part && t.groupTitle ? `${"I".repeat(t.part)}. rész · ${t.groupTitle}` : "";

/** The parts of the Romanian maths exam (Subiectul I, II, III). */
export type ExamPart = 1 | 2 | 3;
export const EXAM_PARTS: ExamPart[] = [1, 2, 3];
export const partLabel = (p: ExamPart) => `${"I".repeat(p)}. rész`;

/**
 * One item of a mock test. Unlike quizzes there are no options: the student
 * types the answer (like on the real exam) and sees the results only at the end.
 * `topicId` is explicit, never derived from the code.
 */
export interface TestItem {
  id: string;
  /** Position within the part, 1-based (order of the list in the admin). */
  number: number;
  /** What the student sees as the item's number, e.g. "3" or "2. a)". */
  label: string;
  topicId: string;
  /** Shared text of a group of sub-items (parts II–III: "Adott az A(x) mátrix…" above a), b), c)); set on the first one. */
  intro?: RichText;
  prompt: RichText;
  /** Accepted answers. A math result can be written several ways (3√3, √27); any match counts. */
  answers: RichText[];
  solution?: RichText;
  /** The teacher's note to the student about this item. */
  hint?: RichText;
  /**
   * "choice": multiple choice – `answers[0]` is the right option, `distractors` the three wrong ones.
   * "proof": an "Igazold, hogy…" item – the student writes the derivation and assesses it against the solution.
   * Missing: the student types the result (checked by lib/answers/check).
   */
  kind?: "choice" | "proof";
  distractors?: RichText[];
  /** Solution video (local .mp4 / media URL). */
  videoUrl?: string;
}

export interface TestPart {
  part: ExamPart;
  items: TestItem[];
}

/** A full mock exam: parts I, II, III (a part may still be empty = "hamarosan"). */
export interface MockTest {
  id: string;
  number: number;
  title: string;
  parts: TestPart[];
  access: Access;
  /** Part I can be tried without logging in (a sample for visitors). */
  guestTrial?: boolean;
}

/** An item of an admin-editable list (formula category, exam profile). */
export interface ResourceListItem {
  id: string;
  title: string;
  order: number;
}

export interface Resource {
  id: string;
  kind: "formulas" | "past-exam";
  title: string;
  year?: number;
  /** Formula collection: its PDF and category. */
  fileUrl: string;
  /** Formula collection: its category; past exam: its profile (both editable lists in the admin). */
  category?: ResourceListItem;
  profile?: ResourceListItem;
  /** Past exam: session name, variant and the PDFs that exist. */
  session?: string;
  variant?: string;
  files?: {
    subjectHu?: string;
    subjectRo?: string;
    baremRo?: string;
    baremHu?: string;
  };
  order?: number;
  access: Access;
}

/* ---------- Users (backend later; the UI already accounts for them) ---------- */

export type Role = "admin" | "student" | "parent";

/**
 * free: only content with `access: "free"`.
 * full: everything (paid, or the admin added the email to the AccessGrant list).
 */
export type Plan = "free" | "full";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  plan: Plan;
}

/** Emails added by the admin that get full access for free. */
export interface AccessGrant {
  email: string;
  note?: string;
}

/**
 * Hungarian definite article for a following word or numeral: "az" before a vowel
 * sound (incl. numerals read as egy/öt/ezer, Roman I/V), otherwise "a".
 * Covers what the app prints: "Az 1. próbatétel", "A 2. próbatétel", "Az I. rész", "A II. rész".
 */
export function article(next: string, capital = false): string {
  const t = next.trim();
  // Roman numerals: only I (első) and V (ötödik) start with a vowel sound.
  const romanToken = /^([IVXLC]+)(?=\.|\s|$)/.exec(t)?.[1];
  const roman = romanToken
    ? romanToken === "I" || romanToken === "V"
      ? "az"
      : "a"
    : null;
  const num = /^\d+/.exec(t)?.[0];
  let a: "a" | "az";
  if (roman) a = roman as "a" | "az";
  // Numerals: egy (1), ezer… (1000–1999), öt/ötven/ötszáz… (5…) start with a vowel sound.
  else if (num)
    a = num === "1" || /^1\d{3}$/.test(num) || num.startsWith("5") ? "az" : "a";
  else a = /^[aáeéiíoóöőuúüű]/i.test(t) ? "az" : "a";
  return capital ? a[0].toUpperCase() + a.slice(1) : a;
}

/** An item label as an ordinal: "3" → "3.", but "1. b)" or "2." stay as they are. */
export const ordinalLabel = (label: string) =>
  /\d$/.test(label.trim()) ? `${label.trim()}.` : label.trim();
