/**
 * Access rules (pure functions, used on the server and in tests).
 *
 *   - "free" content: every logged-in user.
 *   - "premium" content: the admin; users with a valid full plan (Teljes csomag –
 *     students from other schools, later paid by subscription); students listed
 *     in a valid group (Csoport – the teacher's own classes, free) that grants
 *     everything or the specific topic / test.
 *   - A parent sees what any of their children may see.
 * "Valid": no end date, or the end date (inclusive) has not passed yet.
 */
import type { Access } from "../content/types";

export interface AccessInfo {
  /** Everything is open (full plan, staff, or a group with scope "all"). */
  all: boolean;
  /** Topic slugs opened by groups (quizzes, practice sets and videos of these topics). */
  topics: string[];
  /** Mock test numbers opened by groups. */
  tests: number[];
  /** Names of the groups the student belongs to (shown on the account page). */
  groups: string[];
}

export interface GroupGrant {
  name: string;
  /** The students of the group (not their parents). */
  emails: string[];
  scope: "all" | "selected";
  topics: string[];
  tests: number[];
  /** Last day of access (inclusive); empty = no end. */
  validUntil?: string | null;
}

export interface AccessUser {
  email: string;
  role?: string | null;
  plan?: string | null;
  /** Last day of the full plan (inclusive); empty = no end. */
  planValidUntil?: string | null;
}

const DAY = 24 * 60 * 60 * 1000;

/** True while the (inclusive) end date has not passed; no date = always. */
export function isStillValid(until: string | null | undefined, now: Date = new Date()): boolean {
  if (!until) return true;
  const end = new Date(until).getTime();
  return Number.isNaN(end) || now.getTime() < end + DAY;
}

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export function computeAccess(user: AccessUser, groups: GroupGrant[], now: Date = new Date()): AccessInfo {
  const email = normalizeEmail(user.email);
  const mine = groups.filter((g) => g.emails.map(normalizeEmail).includes(email) && isStillValid(g.validUntil, now));
  const staff = user.role === "admin";
  const fullPlan = user.plan === "full" && isStillValid(user.planValidUntil, now);
  return {
    all: staff || fullPlan || mine.some((g) => g.scope === "all"),
    topics: [...new Set(mine.filter((g) => g.scope === "selected").flatMap((g) => g.topics))],
    tests: [...new Set(mine.filter((g) => g.scope === "selected").flatMap((g) => g.tests))],
    groups: mine.map((g) => g.name),
  };
}

/** A parent's access: everything any of their children may open. */
export function mergeAccess(list: AccessInfo[]): AccessInfo {
  return {
    all: list.some((a) => a.all),
    topics: [...new Set(list.flatMap((a) => a.topics))],
    tests: [...new Set(list.flatMap((a) => a.tests))],
    groups: [...new Set(list.flatMap((a) => a.groups))],
  };
}

export interface ContentRef {
  access: Access;
  topicId?: string;
  testNumber?: number;
}

export function canAccess(info: AccessInfo | null, item: ContentRef): boolean {
  if (!info) return false; // not logged in
  if (item.access === "free" || info.all) return true;
  if (item.topicId && info.topics.includes(item.topicId)) return true;
  if (item.testNumber !== undefined && info.tests.includes(item.testNumber)) return true;
  return false;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface Member {
  student: string;
  parents: string[];
}

/**
 * A group's list: one student per line; addresses after the student's on the same
 * line are their parents ("anna@diak.ro, anya@gmail.com"). Lower-cased, duplicates
 * merged (a student listed twice keeps all parents).
 */
export function parseMembers(text: string | null | undefined): { members: Member[]; invalid: string[] } {
  const members: Member[] = [];
  const invalid: string[] = [];
  for (const line of (text ?? "").split(/\r?\n/)) {
    const parts = line
      .split(/[\s,;]+/)
      .map((s) => s.trim().replace(/^<|>$/g, ""))
      .filter(Boolean);
    const valid: string[] = [];
    for (const p of parts) {
      const e = normalizeEmail(p);
      if (EMAIL_RE.test(e)) valid.push(e);
      else invalid.push(p);
    }
    if (!valid.length) continue;
    const [student, ...parents] = valid;
    const known = members.find((m) => m.student === student);
    const target = known ?? { student, parents: [] };
    for (const parent of parents) if (parent !== student && !target.parents.includes(parent)) target.parents.push(parent);
    if (!known) members.push(target);
  }
  return { members, invalid };
}

/** The stored form of a group's list: "student, parent, parent" per line. */
export const formatMembers = (members: Member[]) => members.map((m) => [m.student, ...m.parents].join(", ")).join("\n");

/** Readable temporary password (no 0/O, 1/l/I), e.g. "kH7m-Px3a-Tq9w". */
export function generatePassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

/**
 * Content inherits its topic's lock: a quiz or practice set is premium if it is
 * premium itself OR its topic is. (A "free" quiz under a premium topic stays locked.)
 */
export const strictest = (...levels: Access[]): Access => (levels.includes("premium") ? "premium" : "free");
