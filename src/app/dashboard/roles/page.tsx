"use client";

import { useState } from "react";
import { Badge, IconButton } from "@chakra-ui/react";
import NextLink from "next/link";
import { LuShieldCheck } from "react-icons/lu";
import { z } from "zod";
import { FieldConfig, FormValues } from "@/components/form";
import { AddNewButton, MasterDialog, StatusBadge, useMasterDialog } from "@/components/master";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { useAccess, useAdminGuard, useDeleteRole, useMenuAccess, useRoles, useSaveRole, useUserRoles } from "@/hooks";
import { yesNo } from "@/lib/permissions";
import type { Role, RoleInput } from "@/types";

const fields: FieldConfig[] = [
  {
    name: "roleName",
    label: "Role Name",
    type: "text",
    required: true,
    colSpan: 2,
    schema: z.string().trim().min(1, "Role Name is required").max(50, "Use at most 50 characters"),
  },
  {
    name: "adminAccess",
    label: "Admin access",
    type: "checkbox",
    helperText: "Can open and do everything, without setting permissions.",
  },
  {
    name: "active",
    label: "Active",
    type: "checkbox",
    helperText: "Users with an inactive role can open only the Dashboard.",
  },
];

export default function RolesPage() {
  const [search, setSearch] = useState("");
  const form = useMasterDialog<Role>();
  const { editing } = form;
  const [guardError, setGuardError] = useState<string | null>(null);

  const allowed = useMenuAccess("ROLE_MASTER");
  const { can } = useAccess();
  const { data, isLoading, error, refetch, isFetching } = useRoles();
  const userRoles = useUserRoles();
  const saveRole = useSaveRole();
  const deleteRole = useDeleteRole();
  const checkAdmins = useAdminGuard();

  const term = search.trim().toLowerCase();
  const rows = data?.filter((role) => role.roleName.toLowerCase().includes(term));

  const columns: ColumnConfig<Role>[] = [
    { key: "roleId", header: "ID" },
    { key: "roleName", header: "Role Name" },
    {
      key: "adminAccess",
      header: "Access",
      render: (row) => (
        <Badge colorPalette={row.adminAccess === "Y" ? "blue" : "gray"}>
          {row.adminAccess === "Y" ? "Full (admin)" : "By permission"}
        </Badge>
      ),
    },
    {
      key: "users",
      header: "Users",
      render: (row) =>
        userRoles.data?.filter((entry) => entry.roleId === row.roleId).length ?? "—",
    },
    {
      key: "active",
      header: "Active",
      render: (row) => (
        <StatusBadge active={row.active === "Y"} />
      ),
    },
  ];

  const clearErrors = () => {
    saveRole.reset();
    setGuardError(null);
  };

  const openEdit = (role: Role) => {
    clearErrors();
    form.edit(role);
  };

  const openCreate = () => {
    clearErrors();
    form.create();
  };

  const handleSubmit = (values: FormValues) => {
    const input: RoleInput = {
      roleName: String(values.roleName),
      adminAccess: yesNo(values.adminAccess),
      active: yesNo(values.active),
    };
    if (editing) {
      const problem = checkAdmins({
        roles: data?.map((role) => (role.roleId === editing.roleId ? { ...role, ...input } : role)),
      });
      setGuardError(problem);
      if (problem) return;
    }
    saveRole.mutate(
      { roleId: editing?.roleId, input },
      { onSuccess: form.close }
    );
  };

  return (
    <>
      {allowed.add && <AddNewButton onClick={openCreate} />}
      <DataTable<Role>
        title="Role List"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        columns={columns}
        data={rows}
        rowKey={(row) => row.roleId}
        isLoading={isLoading}
        error={error?.message}
        emptyMessage={term ? "No roles match your search." : "No roles yet."}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search roles..."
        onEdit={allowed.edit ? openEdit : undefined}
        extraActions={(row) => (
          <>
            {row.adminAccess !== "Y" && can("ROLE_PERMISSIONS", "view") && (
              <IconButton aria-label="Permissions" title="Permissions" size="xs" variant="ghost" asChild>
                <NextLink href={`/dashboard/role-permissions?role=${row.roleId}`}>
                  <LuShieldCheck />
                </NextLink>
              </IconButton>
            )}
            {allowed.del && (
              <ConfirmDelete
                title={`Delete ${row.roleName}?`}
                description="This also deletes the role's permissions. A role that users still have can't be deleted."
                onConfirm={() => deleteRole.mutateAsync(row.roleId)}
              />
            )}
          </>
        )}
      />
      {form.open && (
        <MasterDialog
          key={form.version}
          recordLabel="Role"
          fields={fields}
          defaultValues={
            editing
              ? {
                  roleName: editing.roleName,
                  adminAccess: editing.adminAccess === "Y",
                  active: editing.active === "Y",
                }
              : { active: true }
          }
          editingName={editing?.roleName}
          onSubmit={handleSubmit}
          onClose={form.close}
          onOpenRecords={() => void refetch()}
          onNew={allowed.add ? openCreate : undefined}
          isSubmitting={saveRole.isPending}
          formError={guardError ?? saveRole.error?.message}
        />
      )}
    </>
  );
}
