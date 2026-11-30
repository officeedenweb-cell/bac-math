import { addDataAndFileToRequest, type Endpoint, type PayloadRequest } from "payload";
import {
  AttemptError,
  recordQuizAttempt,
  recordSelfAssessment,
  recordTeacherAssessment,
  recordTestAttempt,
  type QuizAttempt,
  type TestAttempt,
} from "../../lib/results/record";
import { isStaffUser } from "../access";

/**
 * POST /api/attempts/test and /api/attempts/quiz: grade + save a finished attempt of the
 * logged-in student. (Not under /api/results/…: that path belongs to the collection's own REST routes.)
 */
function endpoint(path: string, save: (req: PayloadRequest, userId: number | string, body: unknown) => Promise<unknown>): Endpoint {
  return {
    path,
    method: "post",
    handler: async (req) => {
      if (!req.user) return Response.json({ error: "Nem vagy bejelentkezve." }, { status: 401 });
      await addDataAndFileToRequest(req);
      try {
        const doc = (await save(req, req.user.id, req.data ?? {})) as { id: number | string; score: number; total: number };
        return Response.json({ id: doc.id, score: doc.score, total: doc.total });
      } catch (err) {
        if (err instanceof AttemptError) return Response.json({ error: err.message }, { status: 400 });
        req.payload.logger.error({ err }, "Eredmény mentése sikertelen");
        return Response.json({ error: "Az eredményt nem sikerült menteni." }, { status: 500 });
      }
    },
  };
}

export const resultEndpoints: Endpoint[] = [
  endpoint("/attempts/test", (req, userId, body) => recordTestAttempt(req.payload, userId, body as TestAttempt)),
  endpoint("/attempts/quiz", (req, userId, body) => recordQuizAttempt(req.payload, userId, body as QuizAttempt)),
  // The student's "Sikerült / Nem sikerült" for a proof, after the evaluation.
  endpoint("/attempts/self-check", (req, userId, body) =>
    recordSelfAssessment(req.payload, userId, body as { testNumber: number; itemId: string; ok: boolean }),
  ),
  // The teacher overrules it in the admin (Eredmények → a result).
  endpoint("/attempts/teacher-check", (req) => {
    if (!isStaffUser(req.user)) throw new AttemptError("Ehhez tanári jogosultság kell.");
    return recordTeacherAssessment(req.payload, (req.data ?? {}) as { resultId: number; rowId: string; ok: boolean });
  }),
];
