"use client";
/**
 * Student results, stored in the browser for now (backend later).
 * Keyed per user so two students on one computer do not mix results.
 */
import { useSyncExternalStore } from "react";

export interface TestResult {
  testId: string;
  date: string;
  answers: string[];
  correct: boolean[];
  /** Proofs ("Igazold, hogy…"): the student's own verdict after comparing with the solution; null = not yet. */
  assessed?: (boolean | null)[];
}
export interface QuizResult {
  quizId: string;
  date: string;
  score: number;
  total: number;
}

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string): T | null {
  const raw = window.localStorage.getItem(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T | null;
  let value: T | null = null;
  try {
    value = raw ? (JSON.parse(raw) as T) : null;
  } catch {
    value = null;
  }
  cache.set(key, { raw, value });
  return value;
}

function write(key: string, value: unknown) {
  window.localStorage.setItem(key, JSON.stringify(value));
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

const key = (userId: string | undefined, kind: string, id: string) => `bacmath.${kind}.${userId ?? "anon"}.${id}`;

export function useStored<T>(userId: string | undefined, kind: "test" | "quiz", id: string): T | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => read<T>(key(userId, kind, id)),
    () => undefined,
  );
}

export const saveTestResult = (userId: string | undefined, r: TestResult) => write(key(userId, "test", r.testId), r);
export const saveQuizResult = (userId: string | undefined, r: QuizResult) => write(key(userId, "quiz", r.quizId), r);

export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
