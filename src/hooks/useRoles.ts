"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { rolePermissionService, roleService, userRoleService } from "@/services";
import { getAdminUserIds, isAdministratorName } from "@/lib/permissions";
import { getErrorMessage, toast } from "@/lib/toast";
import type { Role, RoleInput, UserMaster, UserRole } from "@/types";
import { useUsers } from "./useUsers";

export function useRoles() {
  return useQuery({ queryKey: ["roles"], queryFn: () => roleService.getAll() });
}

export function useUserRoles() {
  return useQuery({ queryKey: ["userRoles"], queryFn: () => userRoleService.getAll() });
}

/** Every role's permissions. */
export function useRolePermissions() {
  return useQuery({ queryKey: ["rolePermissions"], queryFn: () => rolePermissionService.getAll() });
}

/**
 * Returns a check to run before changing roles, assignments or users: it gives
 * the reason if the change would leave no active user with full access.
 */
export function useAdminGuard() {
  const roles = useRoles();
  const userRoles = useUserRoles();
  const users = useUsers();

  return (change: { roles?: Role[]; userRoles?: UserRole[]; users?: UserMaster[] }): string | null => {
    if (!roles.data || !userRoles.data || !users.data) {
      return "Couldn't check who the administrators are. Try again in a moment.";
    }
    const current = { roles: roles.data, userRoles: userRoles.data, users: users.data };
    const countAdmins = (state: typeof current) => {
      const adminIds = getAdminUserIds(state.roles, state.userRoles);
      return state.users.filter(
        (user) => user.active && (isAdministratorName(user.name) || adminIds.includes(user.userId))
      ).length;
    };

    return countAdmins(current) > 0 && countAdmins({ ...current, ...change }) === 0
      ? "At least one active user must keep an active role with admin access. Give it to another user first."
      : null;
  };
}

export function useSaveRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, input }: { roleId?: number; input: RoleInput }) =>
      roleId == null ? roleService.create(input) : roleService.update(roleId, input),
    onSuccess: (_, { roleId, input }) => {
      toast.success(roleId == null ? "Role created" : "Role updated", input.roleName);
      return queryClient.invalidateQueries({ queryKey: ["roles"] });
    },
    onError: (error) => {
      toast.error("Couldn't save role", getErrorMessage(error));
    },
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (roleId: number) => roleService.remove(roleId),
    onSuccess: () => {
      toast.success("Role deleted");
    },
    onError: (error) => {
      toast.error("Couldn't delete role", getErrorMessage(error));
    },
    // Also on failure: its permissions may already be gone.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["roles"] }),
        queryClient.invalidateQueries({ queryKey: ["rolePermissions"] }),
      ]),
  });
}

export function useSaveRolePermissions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: rolePermissionService.save,
    onSuccess: () => {
      toast.success("Permissions saved");
    },
    onError: (error) => {
      toast.error("Couldn't save all permissions", getErrorMessage(error));
    },
    // Also on failure: some rows may have been saved.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["rolePermissions"] }),
  });
}

export function useSetUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      currentRoleId,
      roleId,
    }: {
      userId: number;
      currentRoleId: number | null;
      /** null removes the user's role. */
      roleId: number | null;
    }) => {
      if (roleId == null) await userRoleService.remove(userId);
      else if (currentRoleId == null) await userRoleService.assign(userId, roleId);
      else await userRoleService.change(userId, roleId);
    },
    onSuccess: (_, { roleId }) => {
      toast.success(roleId == null ? "Role removed" : "Role assigned");
    },
    onError: (error) => {
      toast.error("Couldn't change the user's role", getErrorMessage(error));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["userRoles"] }),
  });
}
