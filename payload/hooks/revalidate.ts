import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from "payload";

/** Cache tag for everything the student-facing pages read from Payload. */
export const CONTENT_TAG = "content";

/**
 * Saving or deleting content in the admin panel makes the frontend show it on
 * the next request. Outside a Next.js request (seed/import scripts) there is no
 * cache to invalidate, so the call is skipped.
 */
async function revalidate() {
  try {
    const { revalidateTag } = await import("next/cache");
    revalidateTag(CONTENT_TAG, { expire: 0 });
  } catch {
    // Not running inside Next.js (e.g. `payload run`): nothing to revalidate.
  }
}

export const revalidateAfterChange: CollectionAfterChangeHook = async ({ doc }) => {
  await revalidate();
  return doc;
};

export const revalidateAfterDelete: CollectionAfterDeleteHook = async ({ doc }) => {
  await revalidate();
  return doc;
};

export const revalidateHooks = { afterChange: [revalidateAfterChange], afterDelete: [revalidateAfterDelete] };
