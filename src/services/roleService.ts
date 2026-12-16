import { apiClient, unwrap } from "@/lib/api/client";
import { ROLE_MASTER, ROLE_TRAN, USER_ROLE } from "@/lib/api/endpoints";
import type { PermissionFlags, Role, RoleInput, RolePermission, UserRole } from "@/types";

export const roleService = {
  getAll() {
    return unwrap<Role[]>(apiClient.get(ROLE_MASTER.ROOT));
  },
  create(input: RoleInput) {
    return unwrap<Role>(apiClient.post(ROLE_MASTER.ROOT, input));
  },
  update(roleId: number, input: RoleInput) {
    return unwrap<Role>(apiClient.put(ROLE_MASTER.BY_ID(roleId), input));
  },
  /** The backend refuses to delete a role that still has menu rights. */
  async remove(roleId: number) {
    const assigned = await unwrap<UserRole[]>(
      apiClient.get(USER_ROLE.ROOT, { params: { roleId } })
    );
    if (assigned.length) {
      throw new Error(
        `This role is assigned to ${assigned.length} user(s). Give them another role first, or set this role inactive.`
      );
    }
    await apiClient.delete(ROLE_TRAN.BY_ROLE(roleId));
    await apiClient.delete(ROLE_MASTER.BY_ID(roleId));
  },
};

export interface PermissionChanges {
  roleId: number;
  created: { menuId: string; flags: PermissionFlags }[];
  updated: { menuId: string; flags: Partial<PermissionFlags> }[];
  removed: string[];
}

export const rolePermissionService = {
  getAll() {
    return unwrap<RolePermission[]>(apiClient.get(ROLE_TRAN.ROOT));
  },
  async save({ roleId, created, updated, removed }: PermissionChanges) {
    if (created.length) {
      await apiClient.post(
        ROLE_TRAN.BULK_INSERT,
        created.map(({ menuId, flags }) => ({ roleId, menuId, ...flags }))
      );
    }
    // PATCH changes only the flags sent, so columns this app doesn't use survive.
    for (const { menuId, flags } of updated) {
      await apiClient.patch(ROLE_TRAN.BY_ID(roleId, menuId), flags);
    }
    for (const menuId of removed) {
      await apiClient.delete(ROLE_TRAN.BY_ID(roleId, menuId));
    }
  },
};

export const userRoleService = {
  getAll() {
    return unwrap<UserRole[]>(apiClient.get(USER_ROLE.ROOT));
  },
  assign(userId: number, roleId: number) {
    return apiClient.post(USER_ROLE.ROOT, { userId, roleId });
  },
  change(userId: number, roleId: number) {
    return apiClient.put(USER_ROLE.BY_USER(userId), { roleId });
  },
  remove(userId: number) {
    return apiClient.delete(USER_ROLE.BY_USER(userId));
  },
};
