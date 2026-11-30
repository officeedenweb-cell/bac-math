import { addDataAndFileToRequest, type Endpoint } from "payload";
import { EXAM_PARTS, type ExamPart } from "../../lib/content/types";
import { isStaffUser } from "../access";

/**
 * POST /api/admin-tools/attach-video
 *   { testId, part, rowId, mediaId | null }  – the solution video of ONE test item
 *   { topicId, mediaId | null }               – a topic's explainer video
 * Attaches (or removes, with mediaId null) the video, leaving everything else
 * unchanged. Used by the admin's "Videók" page, so the teacher never has to open
 * the test's item rows.
 */
export const adminToolEndpoints: Endpoint[] = [
  {
    path: "/admin-tools/attach-video",
    method: "post",
    handler: async (req) => {
      if (!isStaffUser(req.user)) return Response.json({ error: "Ehhez tanári vagy admin fiók kell." }, { status: 403 });
      await addDataAndFileToRequest(req);
      const { testId, part, rowId, topicId, mediaId } = (req.data ?? {}) as {
        testId?: number;
        part?: number;
        rowId?: string;
        topicId?: number;
        mediaId?: number | null;
      };
      if (topicId) {
        await req.payload.update({ collection: "topics", id: topicId, overrideAccess: true, data: { video: mediaId ?? null } });
        return Response.json({ ok: true });
      }
      if (!testId || !EXAM_PARTS.includes(part as ExamPart) || !rowId) return Response.json({ error: "Hibás kérés." }, { status: 400 });

      const key = `part${part}` as "part1" | "part2" | "part3";
      const test = await req.payload.findByID({ collection: "tests", id: testId, depth: 0, overrideAccess: true });
      const items = test[key]?.items ?? [];
      if (!items.some((it) => it.id === rowId)) return Response.json({ error: "A feladat nem található – töltsd újra az oldalt." }, { status: 404 });

      await req.payload.update({
        collection: "tests",
        id: testId,
        overrideAccess: true,
        data: { [key]: { ...test[key], items: items.map((it) => (it.id === rowId ? { ...it, video: mediaId ?? null } : it)) } },
      });
      return Response.json({ ok: true });
    },
  },
];
