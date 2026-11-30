import { addDataAndFileToRequest, type Endpoint } from "payload";
import { normalizeEmail } from "../../lib/access/compute";
import { FamilyError, inviteParent } from "../../lib/access/family";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/family/invite-parent { email } – a logged-in student invites a parent
 * (students from other schools, who are not in the teacher's groups). The parent
 * gets an account (or the child is added to their existing one) and an email.
 */
export const familyEndpoints: Endpoint[] = [
  {
    path: "/family/invite-parent",
    method: "post",
    handler: async (req) => {
      const user = req.user;
      if (!user || user.collection !== "users") return Response.json({ error: "Nem vagy bejelentkezve." }, { status: 401 });
      if (user.role !== "student") return Response.json({ error: "Szülőt csak diákfiókból lehet meghívni." }, { status: 403 });
      await addDataAndFileToRequest(req);
      const email = normalizeEmail(String((req.data as { email?: string } | undefined)?.email ?? ""));
      if (!EMAIL_RE.test(email)) return Response.json({ error: "Adj meg egy érvényes e-mail címet." }, { status: 400 });
      try {
        const outcome = await inviteParent(req.payload, user, email, req);
        return Response.json({ outcome });
      } catch (err) {
        if (err instanceof FamilyError) return Response.json({ error: err.message }, { status: 400 });
        req.payload.logger.error({ err }, "Parent invite failed");
        return Response.json({ error: "A meghívás nem sikerült. Próbáld újra később." }, { status: 500 });
      }
    },
  },
];
