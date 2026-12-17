"use client";

import { useState, type ReactNode } from "react";
import { Badge, Box, Input, NativeSelect, Text, Field } from "@chakra-ui/react";
import { statusSelectStyle } from "@/components/form/statusSelectStyle";
import { MasterDialogFrame, StatusBadge, type MasterDialogFrameProps } from "@/components/master";
import { DataTable, type ColumnConfig } from "@/components/table";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { useMenuRecords } from "@/hooks";
import type { MenuRecord } from "@/types";

/** The same label column as DynamicForm's horizontal layout. */
export const rowLabelStyle = { w: "120px", flexShrink: 0, pt: 1.5, fontSize: "13px", fontWeight: "medium" } as const;

export function FormSelect({
  label,
  value,
  placeholder,
  options,
  helperText,
  required,
  style,
  onChange,
}: {
  label: string;
  value: string;
  /** Leave out when one option is always chosen. */
  placeholder?: string;
  options: { label: string; value: string }[];
  helperText?: ReactNode;
  required?: boolean;
  style?: ReturnType<typeof statusSelectStyle>;
  onChange: (value: string) => void;
}) {
  return (
    <Field.Root flexDirection="row" required={required}>
      <Field.Label {...rowLabelStyle}>{label}{required && <Field.RequiredIndicator />}</Field.Label>
      <Box flex={1} minW={0}>
        <NativeSelect.Root size="sm">
          <NativeSelect.Field value={value} onChange={(event) => onChange(event.target.value)} {...style}>
            {placeholder && <option value="">{placeholder}</option>}
            {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
        {helperText && <Field.HelperText mt={1.5}>{helperText}</Field.HelperText>}
      </Box>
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
      <Field.Root flexDirection="row">
        <Field.Label {...rowLabelStyle}>Display Order</Field.Label>
        <Input
          flex={1}
          size="sm"
          type="number"
          min={0}
          max={9999}
          value={order}
          onChange={(event) => onChange({ order: event.target.value })}
        />
      </Field.Root>
      <FormSelect
        label="Active"
        value={active ? "Y" : "N"}
        options={[
          { label: "Active", value: "Y" },
          { label: "Inactive", value: "N" },
        ]}
        helperText={active ? undefined : "Hidden from the sidebar."}
        style={statusSelectStyle(active)}
        onChange={(value) => onChange({ active: value === "Y" })}
      />
    </>
  );
}

/** The master pop-up around one menu level's fields. */
export function RecordDialog({
  canSave,
  onSave,
  children,
  ...frame
}: Omit<MasterDialogFrameProps, "children" | "saveDisabled"> & {
  canSave: boolean;
  onSave: () => void;
  children: ReactNode;
}) {
  return (
    <MasterDialogFrame {...frame} saveDisabled={!canSave}>
      {(formId) => (
        <Box
          asChild
          display="flex"
          flexDirection="column"
          gap={2}
        >
          <form
            id={formId}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (canSave && !frame.isSubmitting) onSave();
            }}
          >
            {children}
          </form>
        </Box>
      )}
    </MasterDialogFrame>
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
  rows,
  deleteNote,
  onEdit,
  onDelete,
}: {
  title: string;
  nameHeader: string;
  parentHeaders: string[];
  rows: RecordRow[];
  deleteNote: string;
  /** Edit and delete are left out when the user may not do them. */
  onEdit?: (record: MenuRecord) => void;
  onDelete?: (record: MenuRecord) => Promise<unknown>;
}) {
  const { refetch, isFetching } = useMenuRecords();
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();

  const columns: ColumnConfig<RecordRow>[] = [
    {
      key: "name",
      header: nameHeader,
      exportValue: ({ record }) => record.name,
      render: ({ record, warning }) => (
        <>
          <Text fontWeight="medium">{record.name}</Text>
          {warning && <Text fontSize="xs" color="fg.warning">{warning}</Text>}
        </>
      ),
    },
    ...parentHeaders.map((header, level): ColumnConfig<RecordRow> => ({
      key: header,
      header,
      exportValue: ({ parents }) => parents[level] ?? null,
      render: ({ parents }) =>
        parents[level] ? <Badge colorPalette={level === 0 ? "blue" : "green"}>{parents[level]}</Badge> : "—",
    })),
    { key: "order", header: "Order", exportValue: ({ record }) => record.displayOrder ?? null, render: ({ record }) => record.displayOrder ?? "—" },
    { key: "active", header: "Active", exportValue: ({ record }) => record.active ? "Active" : "Inactive", render: ({ record }) => <StatusBadge active={record.active} /> },
  ];

  return (
    <DataTable<RecordRow>
      title={title}
      onRefresh={() => void refetch()}
      isRefreshing={isFetching}
      columns={columns}
      data={rows.filter(({ record, parents }) => [record.name, ...parents].join(" ").toLowerCase().includes(term))}
      rowKey={({ record }) => record.id}
      emptyMessage={term ? "No records match your search." : "No records yet."}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search menu..."
      onEdit={onEdit && (({ record }) => onEdit(record))}
      extraActions={
        onDelete &&
        (({ record }) => (
          <ConfirmDelete
            title={`Delete ${record.name}?`}
            description={deleteNote}
            onConfirm={() => onDelete(record)}
          />
        ))
      }
    />
  );
}
