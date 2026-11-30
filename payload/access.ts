import type { Access, FieldAccess } from "payload";

/** Staff = the admin (the teacher): manages content in the admin panel. */
export const STAFF_ROLES = ["admin"] as const;

type WithRole = { role?: string | null } | null | undefined;
export const isStaffUser = (user: WithRole) => !!user && STAFF_ROLES.includes(user.role as (typeof STAFF_ROLES)[number]);
export const isAdminUser = (user: WithRole) => user?.role === "admin";

export const isStaff: Access = ({ req: { user } }) => isStaffUser(user);
export const isAdmin: Access = ({ req: { user } }) => isAdminUser(user);
export const isAdminField: FieldAccess = ({ req: { user } }) => isAdminUser(user);

/**
 * Content (with correct answers) is read by the frontend through the Local API
 * on the server, which bypasses access control. Over REST/GraphQL only staff
 * can read it, so answers never leak to students' browsers.
 */
export const staffOnlyContent = {
  read: isStaff,
  create: isStaff,
  update: isStaff,
  delete: isStaff,
};
