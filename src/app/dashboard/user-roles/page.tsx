"use client";

import { useState } from "react";
import { Text } from "@chakra-ui/react";
import { FieldConfig, FormValues } from "@/components/form";
import { AddNewButton, MasterDialog, StatusBadge, useMasterDialog } from "@/components/master";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { useAdminGuard, useMenuAccess, useRoles, useSetUserRole, useUserRoles, useUsers } from "@/hooks";
import { toast } from "@/lib/toast";
import type { UserRole } from "@/types";

export default function UserRolesPage() {
  const [search, setSearch] = useState("");
  const [guardError, setGuardError] = useState<string | null>(null);
  const form = useMasterDialog<UserRole>();
  const { editing } = form;

  const allowed = useMenuAccess("USER_ROLES");
  const users = useUsers();
  const roles = useRoles();
  const userRoles = useUserRoles();
  const setUserRole = useSetUserRole();
  const checkAdmins = useAdminGuard();

  const userOf = (userId: number) => users.data?.find((user) => user.userId === userId);
  const userName = (userId: number) => userOf(userId)?.name ?? `User ${userId}`;
  const roleOf = (roleId: number) => roles.data?.find((role) => role.roleId === roleId);
  const roleName = (roleId: number) => roleOf(roleId)?.roleName ?? `Role ${roleId}`;

  const term = search.trim().toLowerCase();
  const rows = userRoles.data?.filter(({ userId, roleId }) =>
    `${userName(userId)} ${roleName(roleId)}`.toLowerCase().includes(term)
  );

  // Each user has one role, so a new assignment lists only users without one.
  const assigned = new Set(userRoles.data?.map(({ userId }) => userId));
  const selectableUsers = users.data?.filter((user) =>
    editing ? user.userId === editing.userId : user.active && !assigned.has(user.userId)
  );

  const fields: FieldConfig[] = [
    {
      name: "userId",
      label: "Username",
      type: "select",
      required: true,
      disabled: !!editing,
      placeholder: "Select user",
      options: selectableUsers?.map((user) => ({ label: user.name, value: String(user.userId) })),
      helperText: !editing && !selectableUsers?.length ? "Every active user already has a role." : undefined,
    },
    {
      name: "roleId",
      label: "Role Name",
      type: "select",
      required: true,
      placeholder: "Select role",
      options: roles.data
        ?.filter((role) => role.active === "Y" || role.roleId === editing?.roleId)
        .map((role) => ({
          label: `${role.roleName}${role.adminAccess === "Y" ? " (admin)" : ""}${role.active === "Y" ? "" : " (inactive)"}`,
          value: String(role.roleId),
        })),
    },
  ];

  const columns: ColumnConfig<UserRole>[] = [
    {
      key: "userId",
      header: "User",
      render: (row) => <Text as="span" fontWeight="medium">{userName(row.userId)}</Text>,
    },
    { key: "roleId", header: "Role", render: (row) => roleName(row.roleId) },
    {
      key: "active",
      header: "User Status",
      render: (row) => <StatusBadge active={!!userOf(row.userId)?.active} />,
    },
  ];

  const refresh = () => void Promise.all([userRoles.refetch(), users.refetch(), roles.refetch()]);

  const clearErrors = () => {
    setUserRole.reset();
    setGuardError(null);
  };

  const openCreate = () => {
    clearErrors();
    form.create();
  };

  /** Why this change isn't allowed, if it isn't. */
  const problemWith = (userId: number, roleId: number | null) => {
    const others = (userRoles.data ?? []).filter((entry) => entry.userId !== userId);
    return checkAdmins({ userRoles: roleId == null ? others : [...others, { userId, roleId }] });
  };

  const handleSubmit = (values: FormValues) => {
    const userId = editing?.userId ?? Number(values.userId);
    const roleId = Number(values.roleId);
    const problem = problemWith(userId, roleId);
    setGuardError(problem);
    if (problem) return;
    setUserRole.mutate({ userId, currentRoleId: editing?.roleId ?? null, roleId }, { onSuccess: form.close });
  };

  const handleDelete = async ({ userId, roleId }: UserRole) => {
    const problem = problemWith(userId, null);
    if (problem) {
      toast.error("Role not removed", problem);
      throw new Error(problem);
    }
    await setUserRole.mutateAsync({ userId, currentRoleId: roleId, roleId: null });
  };

  return (
    <>
      {allowed.edit && <AddNewButton onClick={openCreate} />}
      <DataTable<UserRole>
        title="User Role List"
        onRefresh={refresh}
        isRefreshing={userRoles.isFetching}
        columns={columns}
        data={rows}
        rowKey={(row) => row.userId}
        isLoading={users.isLoading || roles.isLoading || userRoles.isLoading}
        error={(users.error ?? roles.error ?? userRoles.error)?.message}
        emptyMessage={term ? "No user roles match your search." : "No user roles yet."}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search user roles..."
        onEdit={
          allowed.edit
            ? (row) => {
                clearErrors();
                form.edit(row);
              }
            : undefined
        }
        extraActions={
          allowed.edit
            ? (row) => (
                <ConfirmDelete
                  title={`Remove the role of ${userName(row.userId)}?`}
                  description="The user keeps their sign-in but can open only the Dashboard until you give them a role."
                  onConfirm={() => handleDelete(row)}
                />
              )
            : undefined
        }
      />
      {form.open && (
        <MasterDialog
          key={form.version}
          recordLabel="User Role"
          fields={fields}
          defaultValues={editing ? { userId: String(editing.userId), roleId: String(editing.roleId) } : null}
          editingName={editing ? userName(editing.userId) : undefined}
          onSubmit={handleSubmit}
          onClose={form.close}
          onOpenRecords={refresh}
          onNew={allowed.edit ? openCreate : undefined}
          isSubmitting={setUserRole.isPending}
          formLoading={users.isLoading || roles.isLoading || userRoles.isLoading}
          formError={guardError ?? setUserRole.error?.message}
        />
      )}
    </>
  );
}
