import type { Endpoint } from "payload";
import { weeklyReminderEmail } from "../../lib/email/templates";
import { resolveWeeklyChoice } from "../../lib/weekly-choice";
import { addDays, localWeekday, weekKeyOf, weekLabel, weekTitle } from "../../lib/weekly";

/**
 * GET /api/cron/weekly-practice – run once a day by Vercel Cron (vercel.json), which
 * sends "Authorization: Bearer $CRON_SECRET". It
 *   1. saves this week's automatic choice if the teacher chose nothing (so the admin
 *      shows it, and later weeks avoid repeating it);
 *   2. on Sundays, emails the admins who want it if next week is still not chosen.
 * Safe to run more than once a day: nothing is saved or sent twice.
 */
export const weeklyCronEndpoint: Endpoint = {
  path: "/cron/weekly-practice",
  method: "get",
  handler: async (req) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
      return Response.json({ error: "Nincs jogosultság." }, { status: 401 });
    }
    const { payload } = req;
    // For local testing only: ?now=2026-12-13T08:00:00Z pretends another moment.
    const nowParam = new URL(req.url ?? "http://x").searchParams.get("now");
    const now = nowParam && process.env.NODE_ENV !== "production" ? new Date(nowParam) : new Date();

    const report: Record<string, unknown> = { week: weekKeyOf(now) };

    // 1. This week: persist the automatic choice.
    const week = weekKeyOf(now);
    const choice = await resolveWeeklyChoice(payload, week);
    if (choice && !choice.saved) {
      await payload.create({
        collection: "weekly-practice",
        data: { weekStart: `${week}T12:00:00.000Z`, week, title: weekTitle(week), practiceSet: Number(choice.setId), auto: true },
        overrideAccess: true,
      });
      report.autoSaved = choice.setId;
    } else report.thisWeek = choice ? (choice.auto ? "automatikus (már mentve)" : "a tanár választotta") : "nincs megjelölt feladatsor";

    // 2. Sunday: remind about next week.
    if (localWeekday(now) === 6) {
      const next = addDays(week, 7);
      const set = await payload.count({ collection: "weekly-practice", where: { week: { equals: next } }, overrideAccess: true });
      if (set.totalDocs === 0) {
        const [admins] = await Promise.all([
          payload.find({
            collection: "users",
            where: { and: [{ role: { equals: "admin" } }, { weeklyReminder: { not_equals: false } }] },
            pagination: false,
            depth: 0,
            overrideAccess: true,
          }),
        ]);
        const mail = weeklyReminderEmail({ weekLabel: weekLabel(next) });
        const sent: string[] = [];
        for (const a of admins.docs) {
          try {
            await payload.sendEmail({ to: a.email, ...mail });
            sent.push(a.email);
          } catch (err) {
            payload.logger.error({ err, to: a.email }, "Weekly reminder failed");
          }
        }
        report.reminded = sent.length;
      } else report.nextWeek = "már ki van választva";
    }
    return Response.json(report);
  },
};
