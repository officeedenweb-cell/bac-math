/**
 * Resolves what a logged-in user may see, from their plan/role, the teacher's
 * groups and (for a parent) their children. Used by the server-side gate and the
 * /api/users/access endpoint.
 */
import type { Payload } from "payload";
import type { Group, Test, Topic, User } from "../../payload-types";
import { computeAccess, mergeAccess, parseMembers, type AccessInfo, type GroupGrant } from "./compute";
import { parentsOf } from "./family";

export interface Viewer {
  user: Pick<User, "id" | "email" | "name" | "role" | "plan" | "planValidUntil"> & { mustChangePassword: boolean };
  access: AccessInfo;
  /** Parent: their children. Student: their parents. */
  family: { id: number; email: string; name?: string | null }[];
}

const relId = (v: unknown) => Number(v && typeof v === "object" && "id" in v ? (v as { id: number }).id : v);

/** The groups that list this student (substring match narrows; computeAccess compares exactly). */
async function grantsFor(payload: Payload, email: string): Promise<GroupGrant[]> {
  const groups = await payload.find({
    collection: "groups",
    where: { emails: { contains: email.toLowerCase() } },
    depth: 1,
    pagination: false,
    overrideAccess: true,
  });
  return groups.docs.map((g: Group) => ({
    name: g.name,
    emails: parseMembers(g.emails).members.map((m) => m.student),
    scope: g.scope,
    topics: (g.topics ?? []).flatMap((t) => (typeof t === "object" && t ? [(t as Topic).slug || String(t.id)] : [])),
    tests: (g.tests ?? []).flatMap((t) => (typeof t === "object" && t ? [(t as Test).number] : [])),
    validUntil: g.validUntil,
  }));
}

export async function resolveViewer(payload: Payload, user: User): Promise<Viewer> {
  let access = computeAccess(user, await grantsFor(payload, user.email));
  let family: Viewer["family"] = [];

  if (user.role === "parent") {
    // A parent sees what any of their children may see.
    const ids = (user.children ?? []).map(relId).filter(Boolean);
    const children = ids.length
      ? (await payload.find({ collection: "users", where: { id: { in: ids } }, depth: 0, pagination: false, overrideAccess: true })).docs
      : [];
    const childAccess = await Promise.all(children.map(async (c) => computeAccess(c, await grantsFor(payload, c.email))));
    access = mergeAccess([access, ...childAccess]);
    family = children.map((c) => ({ id: c.id, email: c.email, name: c.name }));
  } else if (user.role === "student") {
    family = (await parentsOf(payload, user.id)).map((p) => ({ id: p.id, email: p.email, name: p.name }));
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      plan: user.plan,
      planValidUntil: user.planValidUntil,
      mustChangePassword: !!user.mustChangePassword,
    },
    access,
    family,
  };
}
