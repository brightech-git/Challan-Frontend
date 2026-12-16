import type { AccessAction } from "@/lib/permissions";

export type YesNo = "Y" | "N";

// Mirrors com.Brightech.Challan.RoleMaster.RoleMaster
export interface Role {
  roleId: number;
  roleName: string;
  active: YesNo;
  adminAccess: YesNo;
  updated?: string | null;
}

export type RoleInput = Pick<Role, "roleName" | "active" | "adminAccess">;

export type PermissionFlags = Record<AccessAction, YesNo>;

// Mirrors com.Brightech.Challan.RoleTran.RoleTran (one row per role and menu).
// The backend has more flags; this app only uses the ones in AccessAction.
export interface RolePermission extends PermissionFlags {
  roleId: number;
  menuId: string;
}

// Mirrors com.Brightech.Challan.UserRole.UserRole (one role per user)
export interface UserRole {
  userId: number;
  roleId: number;
}
