"use client";

import { useMemo, useState } from "react";
import { Button } from "@chakra-ui/react";
import { LuPlus } from "react-icons/lu";
import { PageActions } from "@/components/layout";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { FieldConfig, FormValues } from "@/components/form";
import { MasterDialog, StatusBadge, useMasterDialog } from "@/components/master";
import {
  useAdminGuard,
  useCreateUser,
  useDeleteUser,
  useMenuAccess,
  useRoles,
  useUpdateUser,
  useUserRoles,
  useUsers,
} from "@/hooks";
import { UserCreateInput, UserMaster, UserUpdateInput } from "@/types";

/**
 * User Master: the list, with MasterDialog for adding and editing.
 * Create requires a password; edit instead offers optional current/new password fields (matching UserCreateInput / UserUpdateInput).
 * The backend always creates users as active, so only edit offers that field.
 */

const createFields: FieldConfig[] = [
  { name: "name", label: "Name", type: "text", required: true, colSpan: 2 },
  { name: "password", label: "Password", type: "password", required: true, colSpan: 2 },
];

const editFields: FieldConfig[] = [
  { name: "name", label: "Name", type: "text", required: true, colSpan: 2 },
  {
    name: "currentPassword",
    label: "Current Password",
    type: "password",
    colSpan: 1,
    helperText: "Only needed when setting a new password",
  },
  { name: "newPassword", label: "New Password", type: "password", colSpan: 1 },
  { name: "active", label: "Active", type: "checkbox", colSpan: 2 },
];

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const form = useMasterDialog<UserMaster>();
  const { editing } = form;
  const [guardError, setGuardError] = useState<string | null>(null);

  const allowed = useMenuAccess("USER_MASTER");
  const { data: roles } = useRoles();
  const { data: userRoles } = useUserRoles();
  const checkAdmins = useAdminGuard();

  const { data, isLoading, error, refetch, isFetching } = useUsers(search || undefined);
  const { data: allUsers } = useUsers();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();

  const columns: ColumnConfig<UserMaster>[] = useMemo(
    () => [
      { key: "userId", header: "ID" },
      { key: "name", header: "Name" },
      {
        key: "role",
        header: "Role",
        render: (row) => {
          const roleId = userRoles?.find((entry) => entry.userId === row.userId)?.roleId;
          return roles?.find((role) => role.roleId === roleId)?.roleName ?? "—";
        },
      },
      {
        key: "active",
        header: "Active",
        render: (row) => (
          <StatusBadge active={row.active} />
        ),
      },
      {
        key: "createdAt",
        header: "Created",
        render: (row) => (row.createdAt ? new Date(row.createdAt).toLocaleString() : "—"),
      },
    ],
    [roles, userRoles]
  );

  const clearErrors = () => {
    createUser.reset();
    updateUser.reset();
    setGuardError(null);
  };

  const openEdit = (row: UserMaster) => {
    clearErrors();
    form.edit(row);
  };

  const openCreate = () => {
    clearErrors();
    form.create();
  };

  const handleSubmit = async (values: FormValues) => {
    if (editing) {
      const change = { name: String(values.name ?? ""), active: Boolean(values.active) };
      const problem = checkAdmins({
        users: allUsers?.map((user) => (user.userId === editing.userId ? { ...user, ...change } : user)),
      });
      setGuardError(problem);
      if (problem) return;
      const input: UserUpdateInput = {
        ...change,
        currentPassword: (values.currentPassword as string) || undefined,
        newPassword: (values.newPassword as string) || undefined,
      };
      await updateUser.mutateAsync({ id: editing.userId, input });
    } else {
      const input: UserCreateInput = {
        name: String(values.name ?? ""),
        password: String(values.password ?? ""),
        active: true,
      };
      await createUser.mutateAsync(input);
    }
    form.close();
  };

  const handleDelete = async (row: UserMaster) => {
    if (!confirm(`Delete user "${row.name}"?`)) return;
    await deleteUser.mutateAsync(row.userId);
  };

  return (
    <>
      {allowed.add && (
        <PageActions>
          <Button size="sm" onClick={openCreate}>
            <LuPlus /> Add New
          </Button>
        </PageActions>
      )}
      <DataTable<UserMaster>
        title="User List"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        columns={columns}
        data={data}
        rowKey={(row) => row.userId}
        isLoading={isLoading}
        error={error instanceof Error ? error.message : null}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search users..."
        onEdit={allowed.edit ? openEdit : undefined}
        onDelete={handleDelete}
      />
      {form.open && (
        <MasterDialog
          key={form.version}
          recordLabel="User"
          fields={editing ? editFields : createFields}
          defaultValues={editing}
          editingName={editing?.name}
          onSubmit={handleSubmit}
          onClose={form.close}
          onOpenRecords={() => void refetch()}
          onNew={allowed.add ? openCreate : undefined}
          isSubmitting={createUser.isPending || updateUser.isPending}
          formError={guardError ?? createUser.error?.message ?? updateUser.error?.message}
        />
      )}
    </>
  );
}
