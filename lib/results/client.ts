/**
 * Sends a finished attempt to the server (POST /api/attempts/…), where it is graded
 * again and stored. Fire-and-forget: the student already sees the result, and a
 * failed save (e.g. offline) must never get in their way.
 */
import type { QuizAttempt, TestAttempt } from "./record";

function send(path: string, body: unknown) {
  fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {});
}

export const sendTestAttempt = (a: TestAttempt) => send("/api/attempts/test", a);
export const sendQuizAttempt = (a: QuizAttempt) => send("/api/attempts/quiz", a);
/** The student's "Sikerült / Nem sikerült" for a proof, after comparing it with the solution. */
export const sendSelfCheck = (a: { testNumber: number; itemId: string; ok: boolean }) => send("/api/attempts/self-check", a);
