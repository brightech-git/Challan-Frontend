"use client";

import type { ReactNode } from "react";
import { Badge, Box, Button, Field, HStack, IconButton, Input, NativeSelect, Stack, Table, Text } from "@chakra-ui/react";
import { LuPencil, LuPlus, LuRefreshCw } from "react-icons/lu";
import { StatusBadge } from "@/components/master";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import type { MenuRecord } from "@/types";

const panel = { borderWidth: "1px", borderRadius: "xl", bg: "bg.panel", boxShadow: "card" } as const;
const labelStyle = {
  fontSize: "11px",
  fontWeight: "bold",
  color: "fg.muted",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
} as const;

/** Form on the left (above on narrow screens), records on the right. */
export function Split({ form, children }: { form: ReactNode; children: ReactNode }) {
  return (
    <Stack direction={{ base: "column", lg: "row" }} align={{ lg: "start" }} gap={4}>
      {form && (
        <Box {...panel} w={{ base: "full", lg: "280px" }} flexShrink={0} p={4} position={{ lg: "sticky" }} top="66px">
          <Stack gap={4}>{form}</Stack>
        </Box>
      )}
      <Box {...panel} flex={1} minW={0} overflow="hidden">{children}</Box>
    </Stack>
  );
}

export function FormHeader({ title, editing, onReset }: { title: string; editing: boolean; onReset: () => void }) {
  return (
    <HStack justify="space-between">
      <Text as="h2" fontWeight="bold" fontSize="sm">{editing ? `Edit ${title}` : `New ${title}`}</Text>
      {editing && <Button size="2xs" variant="ghost" onClick={onReset}><LuRefreshCw /> Reset</Button>}
    </HStack>
  );
}

export const PanelLabel = ({ children }: { children: ReactNode }) => <Text {...labelStyle} mb={1.5}>{children}</Text>;

export function PanelSelect({
  label,
  value,
  placeholder,
  options,
  onChange,
}: {
  label: string;
  value: string;
  /** Leave out when one option is always chosen. */
  placeholder?: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Field.Root>
      <Field.Label {...labelStyle}>{label}</Field.Label>
      <NativeSelect.Root size="sm">
        <NativeSelect.Field value={value} onChange={(event) => onChange(event.target.value)}>
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </NativeSelect.Field>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
    </Field.Root>
  );
}

/** Offered when editing; new records go last and start active. */
export function OrderAndStatus({
  order,
  active,
  onChange,
}: {
  order: string;
  active: boolean;
  onChange: (change: { order?: string; active?: boolean }) => void;
}) {
  return (
    <>
      <Field.Root>
        <Field.Label {...labelStyle}>Display Order</Field.Label>
        <Input
          size="sm"
          type="number"
          min={0}
          max={9999}
          value={order}
          onChange={(event) => onChange({ order: event.target.value })}
        />
      </Field.Root>
      <PanelSelect
        label="Active"
        value={active ? "Y" : "N"}
        options={[
          { label: "Yes", value: "Y" },
          { label: "No (hidden from the sidebar)", value: "N" },
        ]}
        onChange={(value) => onChange({ active: value === "Y" })}
      />
    </>
  );
}

export function SaveButton({
  label,
  editing,
  disabled,
  loading,
  colorPalette,
  onClick,
}: {
  label: string;
  editing: boolean;
  disabled: boolean;
  loading: boolean;
  colorPalette: string;
  onClick: () => void;
}) {
  return (
    <Button
      size="sm"
      w="full"
      colorPalette={editing ? "orange" : colorPalette}
      disabled={disabled}
      loading={loading}
      onClick={onClick}
    >
      {editing ? <LuRefreshCw /> : <LuPlus />} {editing ? `Update ${label}` : `Create ${label}`}
    </Button>
  );
}

export interface RecordRow {
  record: MenuRecord;
  /** The module, then the sub-module, it belongs to. */
  parents: string[];
  warning?: string;
}

/** The records of one level, with edit and delete. */
export function RecordTable({
  title,
  nameHeader,
  parentHeaders,
  colorPalette,
  rows,
  deleteNote,
  onEdit,
  onDelete,
}: {
  title: string;
  nameHeader: string;
  parentHeaders: string[];
  colorPalette: string;
  rows: RecordRow[];
  deleteNote: string;
  /** Edit and delete are left out when the user may not do them. */
  onEdit?: (record: MenuRecord) => void;
  onDelete?: (record: MenuRecord) => Promise<unknown>;
}) {
  const headers = ["S.No", nameHeader, ...parentHeaders, "Order", "Status", "Actions"];
  return (
    <>
      <HStack px={5} py={3.5} borderBottomWidth="1px" justify="space-between">
        <Text as="h2" fontWeight="bold" fontSize="sm">{title}</Text>
        <Badge colorPalette={colorPalette} borderRadius="full">
          {rows.length} {rows.length === 1 ? "record" : "records"}
        </Badge>
      </HStack>
      <Box overflowX="auto">
        <Table.Root size="sm">
          <Table.Header>
            <Table.Row bg="tableHeaderBg">
              {headers.map((header) => (
                <Table.ColumnHeader key={header} fontSize="11px" textTransform="uppercase" whiteSpace="nowrap">
                  {header}
                </Table.ColumnHeader>
              ))}
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.length === 0 && (
              <Table.Row>
                <Table.Cell colSpan={headers.length} textAlign="center" py={10} color="fg.muted">
                  No records found
                </Table.Cell>
              </Table.Row>
            )}
            {rows.map(({ record, parents, warning }, index) => (
              <Table.Row key={record.id} _hover={{ bg: "brandTint" }}>
                <Table.Cell color="fg.muted">{index + 1}</Table.Cell>
                <Table.Cell fontWeight="semibold">
                  {record.name}
                  {warning && <Text fontSize="xs" fontWeight="normal" color="fg.warning">{warning}</Text>}
                </Table.Cell>
                {parentHeaders.map((header, level) => (
                  <Table.Cell key={header}>
                    {parents[level] ? (
                      <Badge colorPalette={level === 0 ? "blue" : "green"}>{parents[level]}</Badge>
                    ) : (
                      "—"
                    )}
                  </Table.Cell>
                ))}
                <Table.Cell>{record.displayOrder ?? "—"}</Table.Cell>
                <Table.Cell><StatusBadge active={record.active} /></Table.Cell>
                <Table.Cell>
                  <HStack gap={1}>
                    {onEdit && (
                      <IconButton
                        aria-label={`Edit ${record.name}`}
                        title="Edit"
                        size="xs"
                        variant="ghost"
                        onClick={() => onEdit(record)}
                      >
                        <LuPencil />
                      </IconButton>
                    )}
                    {onDelete && (
                      <ConfirmDelete
                        title={`Delete ${record.name}?`}
                        description={deleteNote}
                        onConfirm={() => onDelete(record)}
                      />
                    )}
                  </HStack>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Box>
    </>
  );
}
