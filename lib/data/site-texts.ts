/**
 * The website's editable texts (admin → Oldalszövegek), merged over the defaults:
 * any field left empty in the admin shows the original text. Cached like the
 * content and refreshed when the texts are saved. Server-only.
 */
import config from "@payload-config";
import { cacheLife, cacheTag } from "next/cache";
import { getPayload } from "payload";
import { SITE_TEXT_DEFAULTS, type SiteTexts } from "../content/site-texts";
import { CONTENT_TAG } from "../../payload/hooks/revalidate";

/** Defaults overlaid with the saved values (empty strings / empty lists keep the default). */
function merge<T>(def: T, saved: unknown): T {
  if (typeof def === "string") return (typeof saved === "string" && saved.trim() ? saved : def) as T;
  if (Array.isArray(def)) return (Array.isArray(saved) && saved.length ? saved : def) as T;
  if (def && typeof def === "object") {
    const out: Record<string, unknown> = {};
    const s = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
    for (const [k, v] of Object.entries(def)) out[k] = merge(v, s[k]);
    return out as T;
  }
  return def;
}

export async function getSiteTexts(): Promise<SiteTexts> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("max");
  try {
    const payload = await getPayload({ config });
    const saved = await payload.findGlobal({ slug: "site-texts", depth: 0, overrideAccess: true });
    return merge(SITE_TEXT_DEFAULTS, saved);
  } catch {
    return SITE_TEXT_DEFAULTS;
  }
}
