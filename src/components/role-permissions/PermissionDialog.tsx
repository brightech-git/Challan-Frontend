"use client";

import { useState } from "react";
import { Button, CloseButton, Dialog, HStack, IconButton, Portal, Text } from "@chakra-ui/react";
import { LuSave, LuTrash2 } from "react-icons/lu";
import { ACCESS_ACTIONS, setFlag, toFlags, type AccessAction } from "@/lib/permissions";
import { PermissionTable, type PermissionRow } from "./PermissionTable";

const withAction = (row: PermissionRow, action: AccessAction, on: boolean): PermissionRow =>
  row.page.actions.includes(action) ? { ...row, flags: setFlag(row.flags, action, on) } : row;

const allowAll = (row: PermissionRow) =>
  ACCESS_ACTIONS.reduce((current, action) => withAction(current, action, true), row);

/** Ticks what a role may do on the given pages. Nothing is stored until Save. */
export function PermissionDialog({
  roleName,
  initialRows,
  saving,
  onSave,
  onClose,
}: {
  roleName: string;
  initialRows: PermissionRow[];
  saving: boolean;
  onSave: (rows: PermissionRow[]) => void;
  onClose: () => void;
}) {
  const [rows, setRows] = useState(initialRows);

  return (
    <Dialog.Root
      open
      size="xl"
      scrollBehavior="inside"
      closeOnInteractOutside={false}
      onOpenChange={({ open }) => { if (!open && !saving) onClose(); }}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content maxW="5xl">
            <Dialog.Header>
              <Dialog.Title>Permissions for {roleName}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <HStack justify="space-between" gap={3} mb={3} flexWrap="wrap">
                <Text fontSize="sm" color="fg.muted">Tick what this role can do on each page.</Text>
                <HStack gap={2}>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => setRows(rows.map((row) => ({ ...row, flags: toFlags({ view: "Y" }) })))}
                  >
                    View only
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => setRows(rows.map(allowAll))}>Allow all</Button>
                </HStack>
              </HStack>
              <PermissionTable
                rows={rows}
                onChange={({ page }, action, on) =>
                  setRows(rows.map((row) => (row.page.menuId === page.menuId ? withAction(row, action, on) : row)))
                }
                onChangeAll={(action, on) => setRows(rows.map((row) => withAction(row, action, on)))}
                renderActions={
                  rows.length > 1
                    ? ({ page }) => (
                        <IconButton
                          aria-label={`Leave out ${page.label}`}
                          title="Leave out of this change"
                          size="2xs"
                          variant="subtle"
                          colorPalette="red"
                          onClick={() => setRows(rows.filter((row) => row.page.menuId !== page.menuId))}
                        >
                          <LuTrash2 />
                        </IconButton>
                      )
                    : undefined
                }
              />
            </Dialog.Body>
            <Dialog.Footer>
              <Button size="sm" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
              <Button size="sm" loading={saving} onClick={() => onSave(rows)}><LuSave /> Save</Button>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" disabled={saving} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
