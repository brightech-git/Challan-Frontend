"use client";

import type { ReactNode } from "react";
import { Badge, Box, Checkbox, Table, Text, VisuallyHidden } from "@chakra-ui/react";
import { LuCheck } from "react-icons/lu";
import type { listPages } from "@/lib/menu-sections";
import { ACCESS_ACTIONS, type AccessAction } from "@/lib/permissions";
import type { PermissionFlags } from "@/types";

export const actionLabels: Record<AccessAction, string> = {
  view: "View",
  add: "Add",
  edit: "Edit",
  del: "Delete",
  excel: "Excel",
  print: "Print / PDF",
};

export type PermissionRow = ReturnType<typeof listPages>[number] & { flags: PermissionFlags };

/** How many rows a merged cell covers: 0 when an earlier row already covers this one. */
function rowSpan(rows: PermissionRow[], index: number, keyOf: (row: PermissionRow) => string) {
  const key = keyOf(rows[index]);
  if (index > 0 && keyOf(rows[index - 1]) === key) return 0;
  let end = index + 1;
  while (end < rows.length && keyOf(rows[end]) === key) end++;
  return end - index;
}

const moduleOf = (row: PermissionRow) => row.moduleKey;
const subModuleOf = (row: PermissionRow) => `${row.moduleKey}/${row.subModule ?? ""}`;

/** A role's permissions, one row per page, with module and sub-module cells merged. */
export function PermissionTable({
  rows,
  onChange,
  onChangeAll,
  renderActions,
}: {
  rows: PermissionRow[];
  /** Makes the permissions editable. */
  onChange?: (row: PermissionRow, action: AccessAction, on: boolean) => void;
  /** Adds a checkbox to each action's header that sets every row. */
  onChangeAll?: (action: AccessAction, on: boolean) => void;
  renderActions?: (row: PermissionRow) => ReactNode;
}) {
  const headerProps = { fontSize: "11px", textTransform: "uppercase", whiteSpace: "nowrap" } as const;
  return (
    <Box overflowX="auto">
      <Table.Root size="sm" showColumnBorder>
        <Table.Header>
          <Table.Row bg="tableHeaderBg">
            {["Module", "Sub Module", "Content"].map((header) => (
              <Table.ColumnHeader key={header} {...headerProps}>{header}</Table.ColumnHeader>
            ))}
            {ACCESS_ACTIONS.map((action) => {
              const usable = rows.filter(({ page }) => page.actions.includes(action));
              const count = usable.filter(({ flags }) => flags[action] === "Y").length;
              const all = usable.length > 0 && count === usable.length;
              return (
                <Table.ColumnHeader key={action} {...headerProps} textAlign="center">
                  {onChangeAll && usable.length > 0 ? (
                    <Checkbox.Root
                      size="sm"
                      colorPalette="green"
                      checked={all ? true : count ? "indeterminate" : false}
                      onCheckedChange={() => onChangeAll(action, !all)}
                    >
                      <Checkbox.HiddenInput />
                      <Checkbox.Control />
                      <Checkbox.Label fontSize="11px">
                        {actionLabels[action]}<VisuallyHidden> on all pages</VisuallyHidden>
                      </Checkbox.Label>
                    </Checkbox.Root>
                  ) : (
                    actionLabels[action]
                  )}
                </Table.ColumnHeader>
              );
            })}
            {renderActions && <Table.ColumnHeader {...headerProps} textAlign="center">Actions</Table.ColumnHeader>}
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows.map((row, index) => {
            const moduleSpan = rowSpan(rows, index, moduleOf);
            const subModuleSpan = rowSpan(rows, index, subModuleOf);
            return (
              <Table.Row key={row.page.menuId}>
                {moduleSpan > 0 && (
                  <Table.Cell rowSpan={moduleSpan} textAlign="center" bg="brandTint">
                    <Badge colorPalette="blue">{row.module}</Badge>
                  </Table.Cell>
                )}
                {subModuleSpan > 0 && (
                  <Table.Cell rowSpan={subModuleSpan} textAlign="center">
                    {row.subModule ? <Badge colorPalette="purple">{row.subModule}</Badge> : "—"}
                  </Table.Cell>
                )}
                <Table.Cell>{row.page.label}</Table.Cell>
                {ACCESS_ACTIONS.map((action) => {
                  const on = row.flags[action] === "Y";
                  const name = `${row.page.label}: ${actionLabels[action]}`;
                  return (
                    <Table.Cell key={action} textAlign="center">
                      {!row.page.actions.includes(action) ? (
                        <Text as="span" color="fg.subtle" aria-hidden="true">–</Text>
                      ) : onChange ? (
                        <Checkbox.Root
                          size="sm"
                          colorPalette="green"
                          verticalAlign="middle"
                          checked={on}
                          onCheckedChange={({ checked }) => onChange(row, action, !!checked)}
                        >
                          <Checkbox.HiddenInput aria-label={name} />
                          <Checkbox.Control />
                        </Checkbox.Root>
                      ) : on ? (
                        <Box as="span" display="inline-flex" color="green.fg" role="img" aria-label={`${name}: Yes`}>
                          <LuCheck />
                        </Box>
                      ) : (
                        <Badge size="xs" colorPalette="red">No</Badge>
                      )}
                    </Table.Cell>
                  );
                })}
                {renderActions && <Table.Cell textAlign="center">{renderActions(row)}</Table.Cell>}
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table.Root>
    </Box>
  );
}
