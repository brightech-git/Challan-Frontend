"use client";

import { useMemo, useState } from "react";
import {
  Box,
  Checkbox,
  Field,
  Flex,
  Grid,
  NativeSelect,
  Popover,
  Stack,
  Text,
} from "@chakra-ui/react";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { DynamicForm, FieldConfig, FormValues } from "@/components/form";
import {
  AddNewButton,
  MasterDialogFrame,
  StatusBadge,
  useMasterDialog,
} from "@/components/master";
import {
  useAdminGuard,
  useCreateUser,
  useCostCentres,
  useDeleteUser,
  useMenuAccess,
  useRoles,
  useUpdateUser,
  useUserRoles,
  useUsers,
} from "@/hooks";
import { UserCreateInput, UserMaster, UserUpdateInput } from "@/types";
import type { FinanceMasterRow } from "@/services/financeMasterService";

function CostCentreMultiSelect({
  costCentres,
  selectedIds,
  onChange,
  disabled,
}: {
  costCentres: FinanceMasterRow[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const toggle = (id: string, checked: boolean) =>
    onChange(
      checked
        ? [...new Set([...selectedIds, id])]
        : selectedIds.filter((x) => x !== id),
    );
  const options = [
    ...costCentres.filter(
      (row) => row.active === "Y" || selectedIds.includes(row.costId!),
    ),
    ...selectedIds
      .filter((id) => !costCentres.some((row) => row.costId === id))
      .map((costId) => ({ costId, costName: "Unavailable", active: "N" })),
  ];

  const label =
    selectedIds.length === 0
      ? "Select cost centres…"
      : selectedIds.length === 1
        ? selectedIds[0]
        : `${selectedIds.length} selected`;

  return (
    <Box>
      <Text fontSize="sm" fontWeight="medium" mb={1}>
        User Cost IDs{" "}
        <Box as="span" color="fg.error">
          *
        </Box>
      </Text>
      <Popover.Root
        positioning={{
          placement: "bottom-start",
          strategy: "fixed",
          sameWidth: true,
        }}
      >
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label="User Cost IDs"
            disabled={disabled}
            style={{
              width: "100%",
              textAlign: "left",
              padding: "6px 10px",
              border: "1px solid var(--chakra-colors-border)",
              borderRadius: "var(--chakra-radii-md)",
              background: "var(--chakra-colors-bg)",
              cursor: "pointer",
              fontSize: "13px",
              color:
                selectedIds.length === 0
                  ? "var(--chakra-colors-fg-muted)"
                  : "inherit",
            }}
          >
            <Flex justify="space-between" align="center">
              <span>{label}</span>
              <span style={{ opacity: 0.5 }}>▾</span>
            </Flex>
          </button>
        </Popover.Trigger>
        <Popover.Positioner>
          <Popover.Content width="full" maxH="220px" overflowY="auto" p={2}>
            {options.length === 0 ? (
              <Text fontSize="sm" color="fg.muted" p={2}>
                No active cost centres
              </Text>
            ) : (
              <Stack gap={1}>
                {options.map((c) => (
                  <Checkbox.Root
                    key={c.costId}
                    checked={selectedIds.includes(c.costId!)}
                    onCheckedChange={({ checked }) =>
                      toggle(c.costId!, !!checked)
                    }
                    size="sm"
                    disabled={
                      disabled ||
                      (c.active !== "Y" && !selectedIds.includes(c.costId!))
                    }
                  >
                    <Checkbox.HiddenInput />
                    <Checkbox.Control />
                    <Checkbox.Label fontSize="sm">
                      {c.costId} — {c.costName}
                      {c.active !== "Y" ? " (inactive / unavailable)" : ""}
                    </Checkbox.Label>
                  </Checkbox.Root>
                ))}
              </Stack>
            )}
          </Popover.Content>
        </Popover.Positioner>
      </Popover.Root>
    </Box>
  );
}

/**
 * User Master: the list, with MasterDialog for adding and editing.
 * Create requires a password; edit instead offers optional current/new password fields (matching UserCreateInput / UserUpdateInput).
 * The backend always creates users as active, so only edit offers that field.
 */

const createFields: FieldConfig[] = [
  {
    name: "name",
    label: "Name",
    type: "text",
    required: true,
    colSpan: 2,
    uppercase: true,
  },
  {
    name: "password",
    label: "Password",
    type: "password",
    required: true,
    colSpan: 2,
  },
];

const editFields: FieldConfig[] = [
  {
    name: "name",
    label: "Name",
    type: "text",
    required: true,
    colSpan: 2,
    uppercase: true,
  },
  {
    name: "currentPassword",
    label: "Current Password",
    type: "password",
    colSpan: 2,
    helperText: "Only needed when setting a new password",
  },
  { name: "newPassword", label: "New Password", type: "password", colSpan: 2 },
  { name: "active", label: "Active", type: "checkbox", colSpan: 2 },
];

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const form = useMasterDialog<UserMaster>();
  const { editing } = form;
  const [guardError, setGuardError] = useState<string | null>(null);
  const [selectedCostIds, setSelectedCostIds] = useState<string[]>([]);
  const [centLogin, setCentLogin] = useState("");

  const allowed = useMenuAccess("USER_MASTER");
  const { data: roles } = useRoles();
  const { data: userRoles } = useUserRoles();
  const {
    data: costCentres,
    isLoading: costsLoading,
    error: costsError,
  } = useCostCentres(true);
  const checkAdmins = useAdminGuard();

  const { data, isLoading, error, refetch, isFetching } = useUsers(
    search || undefined,
  );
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
          const roleId = userRoles?.find(
            (entry) => entry.userId === row.userId,
          )?.roleId;
          return roles?.find((role) => role.roleId === roleId)?.roleName ?? "—";
        },
      },
      {
        key: "userCostId",
        header: "User Cost ID",
        render: (row) => row.userCostId ?? "—",
      },
      {
        key: "centLogin",
        header: "Cent Login",
        render: (row) =>
          row.centLogin === "Y" ? "Yes" : row.centLogin === "N" ? "No" : "—",
      },
      {
        key: "active",
        header: "Active",
        render: (row) => <StatusBadge active={row.active} />,
      },
      {
        key: "createdAt",
        header: "Created",
        render: (row) =>
          row.createdAt ? new Date(row.createdAt).toLocaleString() : "—",
      },
    ],
    [roles, userRoles],
  );

  const clearErrors = () => {
    createUser.reset();
    updateUser.reset();
    setGuardError(null);
  };

  const openEdit = (row: UserMaster) => {
    clearErrors();
    setCentLogin(row.centLogin ?? "");
    setSelectedCostIds(
      row.userCostId ? row.userCostId.split(",").map((s) => s.trim()) : [],
    );
    form.edit(row);
  };

  const openCreate = () => {
    clearErrors();
    setCentLogin("");
    setSelectedCostIds([]);
    form.create();
  };

  const handleSubmit = async (formValues: FormValues) => {
    const values: FormValues = { ...formValues, centLogin };
    if (!["Y", "N"].includes(centLogin)) {
      setGuardError("Please select Yes or No for Cent Login.");
      return;
    }
    if (centLogin === "N" && (costsLoading || costsError)) {
      setGuardError(
        "Cost centers could not be loaded. Please retry before saving.",
      );
      return;
    }
    const costIds =
      centLogin === "Y"
        ? ""
        : [
            ...new Set(selectedCostIds.map((id) => id.trim()).filter(Boolean)),
          ].join(",");
    if (centLogin === "N" && !costIds) {
      setGuardError(
        "Please select at least one User Cost ID when Cent Login is No.",
      );
      return;
    }
    if (costIds.length > 100) {
      setGuardError(
        "Selected cost center codes must fit within 100 characters, including commas.",
      );
      return;
    }
    setGuardError(null);
    if (editing) {
      const change = {
        name: String(values.name ?? "")
          .trim()
          .toUpperCase(),
        active: Boolean(values.active),
      };
      const problem = checkAdmins({
        users: allUsers?.map((user) =>
          user.userId === editing.userId ? { ...user, ...change } : user,
        ),
      });
      setGuardError(problem);
      if (problem) return;
      const input: UserUpdateInput = {
        ...change,
        currentPassword: (values.currentPassword as string) || undefined,
        newPassword: (values.newPassword as string) || undefined,
        userCostId: costIds,
        centLogin: String(values.centLogin ?? ""),
      };
      await updateUser.mutateAsync({ id: editing.userId, input });
    } else {
      const input: UserCreateInput = {
        name: String(values.name ?? "")
          .trim()
          .toUpperCase(),
        password: String(values.password ?? ""),
        active: true,
        userCostId: costIds,
        centLogin: String(values.centLogin ?? ""),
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
      {allowed.add && <AddNewButton onClick={openCreate} />}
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
        <MasterDialogFrame
          key={form.version}
          recordLabel="User"
          columns={2}
          maxWidth="480px"
          editingName={editing?.name}
          onClose={form.close}
          onOpenRecords={() => void refetch()}
          onNew={allowed.add ? openCreate : undefined}
          isSubmitting={createUser.isPending || updateUser.isPending}
          saveDisabled={centLogin === "N" && (costsLoading || !!costsError)}
        >
          {(formId) => (
            <Stack gap={4}>
              <DynamicForm
                id={formId}
                columns={2}
                layout="horizontal"
                hideActions
                fields={editing ? editFields : createFields}
                defaultValues={editing ?? undefined}
                onSubmit={handleSubmit}
                isSubmitting={createUser.isPending || updateUser.isPending}
                formError={
                  guardError ??
                  createUser.error?.message ??
                  updateUser.error?.message
                }
              />
              <Grid
                templateColumns={{ base: "1fr", sm: "140px minmax(0, 1fr)" }}
                gap={3}
                alignItems="start"
              >
                <Field.Root required>
                  <Field.Label fontSize="sm" mb={1}>
                    Cent Login <Field.RequiredIndicator />
                  </Field.Label>
                  <NativeSelect.Root
                    size="sm"
                    disabled={createUser.isPending || updateUser.isPending}
                  >
                    <NativeSelect.Field
                      aria-required="true"
                      value={centLogin}
                      onChange={(event) => setCentLogin(event.target.value)}
                    >
                      <option value="" disabled>
                        Select Yes / No
                      </option>
                      <option value="Y">Yes</option>
                      <option value="N">No</option>
                    </NativeSelect.Field>
                    <NativeSelect.Indicator />
                  </NativeSelect.Root>
                </Field.Root>
                {centLogin === "N" && (
                  <Box minW={0}>
                    <CostCentreMultiSelect
                      costCentres={costCentres ?? []}
                      selectedIds={selectedCostIds}
                      onChange={setSelectedCostIds}
                      disabled={
                        costsLoading ||
                        !!costsError ||
                        createUser.isPending ||
                        updateUser.isPending
                      }
                    />
                  </Box>
                )}
              </Grid>
              {centLogin === "N" && costsLoading && (
                <Text role="status" fontSize="xs">
                  Loading cost centers…
                </Text>
              )}
              {centLogin === "N" && costsError && (
                <Text role="alert" color="fg.error" fontSize="sm">
                  {costsError.message}
                </Text>
              )}
            </Stack>
          )}
        </MasterDialogFrame>
      )}
    </>
  );
}
