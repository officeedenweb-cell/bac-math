/**
 * Server-side: who is viewing this request (from the Payload login cookie).
 * Deduplicated per request with React cache(), so several gates on one page
 * cost one lookup.
 */
import config from "@payload-config";
import { headers } from "next/headers";
import { connection } from "next/server";
import { getPayload } from "payload";
import { cache } from "react";
import type { User } from "../../payload-types";
import { resolveViewer, type Viewer } from "./viewer";

export const getCurrentViewer = cache(async (): Promise<Viewer | null> => {
  // Explicitly request-time: nothing Payload does afterwards (dates, token checks) may be
  // treated as part of the static prerender. headers() alone is not enough during
  // Next's instant-navigation validation; connection() is the documented marker.
  await connection();
  const requestHeaders = await headers();
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: requestHeaders });
  if (!user || user.collection !== "users") return null;
  return resolveViewer(payload, user as User);
});
