import type { PermissionFlags, Role, RolePermission, UserRole, YesNo } from "@/types";

/** Role-tran columns this app uses. PDF downloads count as "print". */
export const ACCESS_ACTIONS = ["view", "add", "edit", "del", "excel", "print"] as const;
export type AccessAction = (typeof ACCESS_ACTIONS)[number];

/**
 * Stored in role-tran's menuId column. Renaming one disconnects the
 * permissions already saved for it.
 */
export type MenuId =
  | "USER_MASTER"
  | "ROLE_MASTER"
  | "ROLE_PERMISSIONS"
  | "USER_ROLES"
  | "MENU_MASTER"
  | "COMPANY_MASTER"
  | "METAL_MASTER"
  | "CHALLAN_FORMATS"
  | "COPY_LABELS"
  | "COMPANY_ACCOUNTS"
  | "VENDOR_ACCOUNTS"
  | "VENDOR_PAYMENTS"
  | "TRANSACTION_ENTRIES"
  | "RECEIPT_GENERATION"
  | "LOGISTICS_CREATE"
  | "LOGISTICS_SAVED"
  | "TRANSACTION_REPORT";

export const yesNo = (value: unknown): YesNo => (value ? "Y" : "N");

export const isActiveAdminRole = (role: Role) => role.active === "Y" && role.adminAccess === "Y";

/**
 * These users get full access whatever their role. The backend does this for
 * "administrator"; "kiruba" is this app's own rule (see useAuth).
 */
export const isAdministratorName = (name: string) =>
  ["kiruba", "administrator"].includes(name.trim().toLowerCase());

/** Users holding an active admin role. */
export function getAdminUserIds(roles: Role[], userRoles: UserRole[]): number[] {
  const adminRoleIds = new Set(roles.filter(isActiveAdminRole).map((role) => role.roleId));
  return userRoles.filter((entry) => adminRoleIds.has(entry.roleId)).map((entry) => entry.userId);
}

/** The backend compares menu ids ignoring case, so do the same. */
export function findPermission(rows: RolePermission[] | undefined, menuId: string) {
  return rows?.find((row) => row.menuId.toUpperCase() === menuId.toUpperCase());
}

export function toFlags(row?: Partial<PermissionFlags>): PermissionFlags {
  return Object.fromEntries(
    ACCESS_ACTIONS.map((action) => [action, yesNo(row?.[action] === "Y")])
  ) as PermissionFlags;
}

/**
 * Every other action needs "view" to be reachable: granting one also grants
 * view, and removing view removes the rest.
 */
export function setFlag(flags: PermissionFlags, action: AccessAction, on: boolean): PermissionFlags {
  if (action === "view" && !on) return toFlags();
  return { ...flags, [action]: yesNo(on), ...(on ? { view: "Y" as const } : {}) };
}
