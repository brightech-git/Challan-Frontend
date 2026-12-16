"use client";

import { Suspense, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Center,
  Grid,
  HStack,
  IconButton,
  NativeSelect,
  Spinner,
  Stack,
  Tabs,
  Text,
} from "@chakra-ui/react";
import { useSearchParams } from "next/navigation";
import { LuChevronDown, LuChevronRight, LuCircleAlert, LuEye, LuPencil, LuPlus, LuShieldCheck } from "react-icons/lu";
import { PermissionDialog } from "@/components/role-permissions/PermissionDialog";
import { PermissionTable, type PermissionRow } from "@/components/role-permissions/PermissionTable";
import { PermissionTree } from "@/components/role-permissions/PermissionTree";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { useMenuAccess, useMenuSections, useRolePermissions, useRoles, useSaveRolePermissions } from "@/hooks";
import { listPages, type MenuPage } from "@/lib/menu-sections";
import { ACCESS_ACTIONS, findPermission, toFlags, type MenuId } from "@/lib/permissions";
import type { PermissionFlags, Role } from "@/types";

type Permissions = ReadonlyMap<MenuId, PermissionFlags>;

const card = { borderWidth: "1px", borderRadius: "xl", bg: "bg.panel", boxShadow: "card" } as const;

const changedActions = (before: PermissionFlags, after: PermissionFlags) =>
  ACCESS_ACTIONS.filter((action) => before[action] !== after[action]);

const permissionCount = (count: number) => `${count} ${count === 1 ? "permission" : "permissions"}`;

/** One role's saved permissions, opened on demand. */
function RoleCard({
  role,
  rows,
  onEdit,
  onDelete,
}: {
  role: Role;
  rows: PermissionRow[];
  onEdit?: () => void;
  onDelete?: (row: PermissionRow) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const isAdmin = role.adminAccess === "Y";
  return (
    <Box as="section" aria-label={role.roleName} {...card} overflow="hidden">
      <HStack justify="space-between" gap={3} px={4} py={3} bg="#1E3A5F" color="white" flexWrap="wrap">
        <HStack gap={3}>
          <Center boxSize={8} borderRadius="md" bg="whiteAlpha.200"><LuShieldCheck aria-hidden="true" /></Center>
          <Box>
            <Text fontSize="sm" fontWeight="bold">{role.roleName}</Text>
            <HStack gap={2} mt={0.5}>
              <Badge size="xs" bg="whiteAlpha.300" color="white">{isAdmin ? "Full access" : permissionCount(rows.length)}</Badge>
              {role.active !== "Y" && <Badge size="xs" colorPalette="red">Inactive</Badge>}
            </HStack>
          </Box>
        </HStack>
        {!isAdmin && (
          <HStack gap={2}>
            {onEdit && (
              <Button
                size="xs"
                variant="outline"
                bg="transparent"
                color="white"
                borderColor="whiteAlpha.400"
                _hover={{ bg: "whiteAlpha.200" }}
                onClick={onEdit}
              >
                <LuPencil /> Edit
              </Button>
            )}
            <Button
              size="xs"
              variant="ghost"
              color="white"
              _hover={{ bg: "whiteAlpha.200" }}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <LuChevronDown /> : <LuChevronRight />} {open ? "Hide" : "Show"}
            </Button>
          </HStack>
        )}
      </HStack>
      {open &&
        (rows.length ? (
          <PermissionTable
            rows={rows}
            renderActions={
              onDelete &&
              ((row) => (
                <ConfirmDelete
                  title={`Remove ${row.page.label} from ${role.roleName}?`}
                  description="Users with this role won't be able to open the page after their next sign-in."
                  onConfirm={() => onDelete(row)}
                />
              ))
            }
          />
        ) : (
          <Text py={6} textAlign="center" fontSize="sm" color="fg.muted">No permissions yet.</Text>
        ))}
    </Box>
  );
}

function RolePermissions() {
  const requestedRoleId = Number(useSearchParams().get("role"));
  const allowed = useMenuAccess("ROLE_PERMISSIONS");
  const roles = useRoles();
  const permissions = useRolePermissions();
  const save = useSaveRolePermissions();
  const sections = useMenuSections();

  const [roleId, setRoleId] = useState<number | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<MenuId>>(new Set());
  /** The pages open in the dialog. */
  const [editor, setEditor] = useState<{ role: Role; rows: PermissionRow[] } | null>(null);

  const role = roles.data?.find((entry) => entry.roleId === (roleId ?? requestedRoleId));
  const isAdmin = role?.adminAccess === "Y";
  const pages = listPages(sections);

  const savedRowsOf = (id: number) => permissions.data?.filter((row) => row.roleId === id);
  const savedOf = (id: number): Permissions => {
    const rows = savedRowsOf(id);
    return new Map(
      pages.flatMap(({ page }) => {
        const row = findPermission(rows, page.menuId);
        return row ? [[page.menuId, toFlags(row)] as const] : [];
      })
    );
  };
  const toRows = (entries: Permissions): PermissionRow[] =>
    pages.flatMap((entry) => {
      const flags = entries.get(entry.page.menuId);
      return flags ? [{ ...entry, flags }] : [];
    });

  const saved: Permissions = role ? savedOf(role.roleId) : new Map();
  const savedRows = toRows(saved);

  const selectRole = (id: number) => {
    setSelected(new Set());
    setRoleId(id);
  };

  const toggleSelected = (toggled: MenuPage[], on: boolean) => {
    const next = new Set(selected);
    for (const { menuId } of toggled) {
      if (on) next.add(menuId);
      else next.delete(menuId);
    }
    setSelected(next);
  };

  // A page the role already has opens with its saved permissions.
  const addRows = () => {
    if (!role) return;
    setEditor({
      role,
      rows: pages
        .filter(({ page }) => selected.has(page.menuId))
        .map((entry) => ({ ...entry, flags: saved.get(entry.page.menuId) ?? toFlags({ view: "Y" }) })),
    });
  };

  // The saved rows may spell a menu id in another case.
  const savedId = (id: number, menuId: MenuId) => findPermission(savedRowsOf(id), menuId)?.menuId ?? menuId;

  const saveRows = (target: Role, rows: PermissionRow[]) => {
    const before = savedOf(target.roleId);
    const created = rows
      .filter(({ page }) => !before.has(page.menuId))
      .map(({ page, flags }) => ({ menuId: page.menuId, flags }));
    const updated = rows.flatMap(({ page, flags }) => {
      const old = before.get(page.menuId);
      const changed = old ? changedActions(old, flags) : [];
      return changed.length
        ? [{
            menuId: savedId(target.roleId, page.menuId),
            flags: Object.fromEntries(changed.map((action) => [action, flags[action]])),
          }]
        : [];
    });
    const done = () => {
      setEditor(null);
      setSelected(new Set());
    };
    if (!created.length && !updated.length) return done();
    save.mutate({ roleId: target.roleId, created, updated, removed: [] }, { onSuccess: done });
  };

  const removePage = (target: Role, row: PermissionRow) =>
    save.mutateAsync({
      roleId: target.roleId,
      created: [],
      updated: [],
      removed: [savedId(target.roleId, row.page.menuId)],
    });

  // A failed refresh keeps the loaded data, so unsaved ticks aren't lost.
  if (!roles.data || !permissions.data) {
    const error = (roles.error ?? permissions.error)?.message;
    if (error) return <Center py={10} px={4}><Text role="alert" color="fg.error">{error}</Text></Center>;
    return <Center py={10}><Spinner /></Center>;
  }

  const permissionForm = (
    <Box as="section" aria-label="Role transaction" {...card} p={4}>
      <HStack gap={2.5} mb={4}>
        <Center boxSize={7} borderRadius="sm" bg="#1E3A5F" color="white"><LuShieldCheck size={14} aria-hidden="true" /></Center>
        <Text as="h2" fontSize="sm" fontWeight="bold">Add Permissions</Text>
      </HStack>
      <Stack gap={4}>
        <NativeSelect.Root size="sm" disabled={save.isPending}>
          <NativeSelect.Field
            aria-label="Role"
            value={role?.roleId ?? ""}
            onChange={(event) => selectRole(Number(event.target.value))}
          >
            <option value="">Select role…</option>
            {roles.data.map((entry) => (
              <option key={entry.roleId} value={entry.roleId}>
                {entry.roleName}
                {entry.adminAccess === "Y" ? " (admin)" : ""}
                {entry.active === "Y" ? "" : " (inactive)"}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
        {isAdmin ? (
          <Text fontSize="sm" color="fg.muted">
            {role?.roleName} has admin access, so it can open and do everything. Turn that off in Role Master to choose
            permissions.
          </Text>
        ) : (
          <>
            <Box>
              <HStack justify="space-between" mb={2}>
                <Text fontSize="xs" fontWeight="bold" color="fg.muted" textTransform="uppercase">Pages</Text>
                {selected.size > 0 && <Badge colorPalette="blue" borderRadius="full">{selected.size} selected</Badge>}
              </HStack>
              <Box maxH="380px" overflowY="auto" borderWidth="1px" borderRadius="md" p={2}>
                <PermissionTree
                  sections={sections}
                  selected={selected}
                  added={new Set(saved.keys())}
                  disabled={save.isPending}
                  onToggle={toggleSelected}
                />
              </Box>
            </Box>
            <Button size="sm" disabled={!role || !selected.size || save.isPending} onClick={addRows}>
              <LuPlus /> Add Row(s)
            </Button>
          </>
        )}
      </Stack>
    </Box>
  );

  const savedPanel = (
    <Box as="section" aria-label="Saved permissions" {...card} p={4} minW={0}>
      <HStack justify="space-between" gap={2} mb={3} flexWrap="wrap">
        <HStack gap={2}>
          <Text as="h2" fontSize="sm" fontWeight="bold">
            {role ? `${role.roleName} Permissions` : "Saved Permissions"}
          </Text>
          <Badge colorPalette={savedRows.length ? "blue" : "gray"} borderRadius="full">{savedRows.length}</Badge>
        </HStack>
        {role && !isAdmin && savedRows.length > 0 && (
          <Button size="xs" variant="outline" onClick={() => setEditor({ role, rows: savedRows })}>
            <LuPencil /> Edit all
          </Button>
        )}
      </HStack>
      {!role || isAdmin || !savedRows.length ? (
        <Stack align="center" justify="center" minH="200px" gap={2} color="fg.muted" textAlign="center">
          <LuCircleAlert size={20} aria-hidden="true" />
          <Text fontSize="sm">
            {!role ? "No role selected" : isAdmin ? "This role needs no rows" : "No permissions yet"}
          </Text>
          {!isAdmin && (
            <Text fontSize="xs">Select a role and pages, then click &quot;Add Row(s)&quot;</Text>
          )}
        </Stack>
      ) : (
        <PermissionTable
          rows={savedRows}
          renderActions={(row) => (
            <HStack justify="center" gap={1}>
              <IconButton
                aria-label={`Edit ${row.page.label}`}
                title="Edit"
                size="xs"
                variant="ghost"
                onClick={() => setEditor({ role, rows: [row] })}
              >
                <LuPencil />
              </IconButton>
              <ConfirmDelete
                title={`Remove ${row.page.label} from ${role.roleName}?`}
                description="Users with this role won't be able to open the page after their next sign-in."
                onConfirm={() => removePage(role, row)}
              />
            </HStack>
          )}
        />
      )}
    </Box>
  );

  return (
    <>
      <Tabs.Root defaultValue={allowed.edit ? "create" : "view"} variant="enclosed">
        <Tabs.List mb={3}>
          {allowed.edit && (
            <Tabs.Trigger value="create"><LuShieldCheck aria-hidden="true" /> Create Role Transaction</Tabs.Trigger>
          )}
          <Tabs.Trigger value="view"><LuEye aria-hidden="true" /> View Role Transactions</Tabs.Trigger>
        </Tabs.List>
        {allowed.edit && (
          <Tabs.Content value="create" p={0}>
            <Grid templateColumns={{ base: "minmax(0, 1fr)", xl: "340px minmax(0, 1fr)" }} gap={4} alignItems="start">
              {permissionForm}
              {savedPanel}
            </Grid>
          </Tabs.Content>
        )}
        <Tabs.Content value="view" p={0}>
          <Stack gap={4}>
            {!roles.data.length && (
              <Text py={10} textAlign="center" color="fg.muted">Create a role in Role Master first.</Text>
            )}
            {roles.data.map((entry) => (
              <RoleCard
                key={entry.roleId}
                role={entry}
                rows={toRows(savedOf(entry.roleId))}
                onEdit={
                  allowed.edit && savedOf(entry.roleId).size > 0
                    ? () => setEditor({ role: entry, rows: toRows(savedOf(entry.roleId)) })
                    : undefined
                }
                onDelete={allowed.edit ? (row) => removePage(entry, row) : undefined}
              />
            ))}
          </Stack>
        </Tabs.Content>
      </Tabs.Root>
      {editor && (
        <PermissionDialog
          roleName={editor.role.roleName}
          initialRows={editor.rows}
          saving={save.isPending}
          onSave={(rows) => saveRows(editor.role, rows)}
          onClose={() => setEditor(null)}
        />
      )}
    </>
  );
}

export default function RolePermissionsPage() {
  return (
    <Suspense>
      <RolePermissions />
    </Suspense>
  );
}
