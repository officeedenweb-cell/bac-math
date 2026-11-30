/**
 * Parent ↔ child links. A parent account (role "parent") lists its children in
 * `children`; it can follow their results and see what they may see.
 * Used by the group invites (admin) and by a student inviting a parent themselves.
 */
import type { Payload, PayloadRequest } from "payload";
import type { User } from "../../payload-types";
import { INVITE_LINK_DAYS, parentInviteEmail, parentLinkedEmail } from "../email/templates";
import { generatePassword, normalizeEmail } from "./compute";

export type ParentInviteOutcome = "created" | "linked" | "already";

export class FamilyError extends Error {}

const idOf = (v: unknown) => Number(v && typeof v === "object" && "id" in v ? (v as { id: number }).id : v);

/** How the parent sees the child in emails / pages: name, or email when there is no name. */
export const childLabel = (child: Pick<User, "name" | "email">) => child.name?.trim() || child.email;

/**
 * Makes `parentEmail` a parent of `child`:
 *   - no account yet → a parent account + "set your password" email;
 *   - existing parent → the child is added + a short notice;
 *   - already linked → nothing.
 * A student's or the admin's address cannot become a parent account.
 */
export async function inviteParent(
  payload: Payload,
  child: Pick<User, "id" | "email" | "name">,
  rawEmail: string,
  req?: PayloadRequest,
): Promise<ParentInviteOutcome> {
  const email = normalizeEmail(rawEmail);
  if (email === normalizeEmail(child.email)) throw new FamilyError("A szülő címe nem lehet ugyanaz, mint a diáké.");
  const existing = (
    await payload.find({ collection: "users", where: { email: { equals: email } }, limit: 1, depth: 0, overrideAccess: true, req })
  ).docs[0];

  if (!existing) {
    await payload.create({
      collection: "users",
      data: { email, password: generatePassword(), role: "parent", plan: "free", mustChangePassword: false, children: [child.id] },
      overrideAccess: true,
      req,
    });
    const token = await payload.forgotPassword({
      collection: "users",
      data: { email },
      disableEmail: true,
      expiration: INVITE_LINK_DAYS * 24 * 60 * 60 * 1000,
      req,
    });
    if (!token) throw new FamilyError("Nem sikerült meghívó linket készíteni.");
    await payload.sendEmail({ to: email, ...parentInviteEmail({ email, token, child: childLabel(child) }) });
    return "created";
  }

  if (existing.role !== "parent") throw new FamilyError(`A(z) ${email} cím már egy ${existing.role === "student" ? "diák" : "tanári"} fiókhoz tartozik.`);
  const children = (existing.children ?? []).map(idOf);
  if (children.includes(Number(child.id))) return "already";
  await payload.update({ collection: "users", id: existing.id, data: { children: [...children, Number(child.id)] }, overrideAccess: true, req });
  await payload.sendEmail({ to: email, ...parentLinkedEmail({ child: childLabel(child) }) });
  return "linked";
}

/** The parents of a student (for the account page). */
export async function parentsOf(payload: Payload, childId: number | string) {
  const res = await payload.find({
    collection: "users",
    where: { and: [{ role: { equals: "parent" } }, { children: { in: [childId] } }] },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  });
  return res.docs;
}
