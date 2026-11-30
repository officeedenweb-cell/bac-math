import { addDataAndFileToRequest, type Endpoint, type PayloadRequest } from "payload";
import { buildCheatSheet, buildTemplate, CHEATSHEET_NAME, isTemplateName } from "../../lib/docx/build-templates";
import { analyzeDocx, commitDocx } from "../../lib/import/docx-import";
import { isStaffUser } from "../access";

const MAX_BYTES = 10 * 1024 * 1024; // a content docx is a few hundred KB at most

/** Reads the uploaded docx (sent as base64 JSON by the admin import page). */
async function readUpload(req: PayloadRequest): Promise<Uint8Array | Response> {
  if (!isStaffUser(req.user)) return Response.json({ error: "Ehhez tanári vagy admin fiók kell." }, { status: 403 });
  await addDataAndFileToRequest(req);
  const base64 = typeof req.data?.file === "string" ? req.data.file : "";
  if (!base64) return Response.json({ error: "Nincs fájl a kérésben." }, { status: 400 });
  const bytes = new Uint8Array(Buffer.from(base64, "base64"));
  if (bytes.byteLength > MAX_BYTES) return Response.json({ error: "A fájl túl nagy (legfeljebb 10 MB)." }, { status: 413 });
  return bytes;
}

/**
 * POST /api/import/preview → parse + validate, no writes. POST /api/import/commit → save.
 * GET /api/import/template/<file>.docx → a template, built now with the current topic list
 * (or the formula cheat sheet, BACmath_Kepletiras_puska.docx).
 */
export const importEndpoints: Endpoint[] = [
  {
    path: "/import/template/:name",
    method: "get",
    handler: async (req) => {
      if (!isStaffUser(req.user)) return Response.json({ error: "Ehhez tanári vagy admin fiók kell." }, { status: 403 });
      const name = String(req.routeParams?.name ?? "");
      if (!isTemplateName(name) && name !== CHEATSHEET_NAME) return Response.json({ error: "Nincs ilyen sablon." }, { status: 404 });
      let bytes: Uint8Array;
      if (name === CHEATSHEET_NAME) bytes = buildCheatSheet();
      else {
        const topics = await req.payload.find({ collection: "topics", pagination: false, depth: 0, sort: "sortKey", overrideAccess: true });
        bytes = buildTemplate(
          name,
          topics.docs.map((t) => ({ code: t.code ?? "", title: t.title })),
        );
      }
      return new Response(Buffer.from(bytes), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="${name}"`,
          "Cache-Control": "no-store",
        },
      });
    },
  },
  {
    path: "/import/preview",
    method: "post",
    handler: async (req) => {
      const bytes = await readUpload(req);
      if (bytes instanceof Response) return bytes;
      return Response.json(await analyzeDocx(req.payload, bytes));
    },
  },
  {
    path: "/import/commit",
    method: "post",
    handler: async (req) => {
      const bytes = await readUpload(req);
      if (bytes instanceof Response) return bytes;
      try {
        return Response.json(await commitDocx(req.payload, bytes));
      } catch (err) {
        return Response.json({ error: err instanceof Error ? err.message : "Az importálás nem sikerült." }, { status: 400 });
      }
    },
  },
];
