import type { RolePermission, YesNo } from "./role";

// Mirrors com.Brightech.Challan.UserMaster.UserMaster
export interface UserMaster {
  userId: number;
  name: string;
  password?: string | null;
  createdAt?: string | null;
  createdBy?: number | null;
  updatedAt?: string | null;
  active: boolean;
  userCostId?: string | null;
  centLogin?: string | null;
}

// Payload for POST /users (create). Backend takes the raw entity.
export interface UserCreateInput {
  name: string;
  password: string;
  active: boolean;
  userCostId?: string | null;
  centLogin?: string | null;
}

// Mirrors com.Brightech.Challan.UserMaster.DTO.UserUpdateDTO
export interface UserUpdateInput {
  name?: string;
  currentPassword?: string;
  newPassword?: string;
  active?: boolean;
  userCostId?: string | null;
  centLogin?: string | null;
}

export interface LoginInput {
  name: string;
  password: string;
}

// Mirrors com.Brightech.Challan.UserMaster.DTO.LoginResponse
export interface LoginResponse {
  userCostId?: string | null;
  centLogin?: string | null;
  userId: number;
  name: string;
  active: boolean;
  roleName: string | null;
  /** "Y": full access. "N": only the menus in paths. */
  adminAccess: YesNo;
  paths: RolePermission[];
}

// The user object we persist client-side after a successful login.
export type AuthUser = LoginResponse & { selectedCostId?: string; selectedCostName?: string };
