"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { FieldConfig, FormValues } from "@/components/form";
import { AddNewButton, MasterDialog, StatusBadge, useMasterDialog } from "@/components/master";
import { useCreateMetalMast, useMenuAccess, useMetalMasts, useUpdateMetalMast } from "@/hooks";
import { MetalMast, MetalMastInput } from "@/types";

/**
 * Metal Master CRUD page — follows the same DataTable + MasterDialog
 * shape as Company/Users. Note the backend has no delete endpoint for
 * metals (see metalMastService), so deactivating a metal is done via the
 * "Active" checkbox on edit rather than a delete action — DataTable's
 * onDelete prop is intentionally omitted here.
 *
 * metalId is a single-character code (DB column is length 1), matching
 * how the real MetalMast entity is defined.
 */

const metalFields: FieldConfig[] = [
  {
    name: "metalId",
    label: "Metal ID",
    type: "text",
    required: true,
    colSpan: 1,
    placeholder: "e.g. G",
    helperText: "Single character code",
  },
  { name: "metalName", label: "Metal Name", type: "text", required: true, colSpan: 1 },
  { name: "tType", label: "Type", type: "text", colSpan: 1, placeholder: "e.g. W" },
  { name: "displayOrder", label: "Display Order", type: "number", colSpan: 1 },
  { name: "active", label: "Active", type: "checkbox", colSpan: 1 },
];

export default function MetalMasterPage() {
  const [search, setSearch] = useState("");
  const form = useMasterDialog<MetalMast>();
  const { editing } = form;
  const allowed = useMenuAccess("METAL_MASTER");

  const { data, isLoading, error, refetch, isFetching } = useMetalMasts(search || undefined);
  const createMetal = useCreateMetalMast();
  const updateMetal = useUpdateMetalMast();

  const columns: ColumnConfig<MetalMast>[] = useMemo(
    () => [
      { key: "metalId", header: "ID" },
      { key: "metalName", header: "Name" },
      { key: "tType", header: "Type" },
      { key: "displayOrder", header: "Order" },
      {
        key: "active",
        header: "Active",
        render: (row) => (
          <StatusBadge active={row.active} />
        ),
      },
    ],
    []
  );

  const clearErrors = () => {
    createMetal.reset();
    updateMetal.reset();
  };

  const openEdit = (row: MetalMast) => {
    clearErrors();
    form.edit(row);
  };

  const openCreate = () => {
    clearErrors();
    form.create();
  };

  const handleSubmit = async (values: FormValues) => {
    // userId is set server-side from the auth header regardless of what's
    // sent here — the placeholder keeps MetalMastInput's required field
    // satisfied without pretending the client controls it.
    const input: MetalMastInput = {
      metalId: String(values.metalId ?? ""),
      metalName: String(values.metalName ?? ""),
      userId: 0,
      tType: (values.tType as string) || null,
      displayOrder: values.displayOrder != null ? Number(values.displayOrder) : null,
      autoGenerator: null,
      active: Boolean(values.active),
    };

    if (editing) {
      await updateMetal.mutateAsync({ id: editing.metalId, input });
    } else {
      await createMetal.mutateAsync(input);
    }
    form.close();
  };

  return (
    <>
      {allowed.add && <AddNewButton onClick={openCreate} />}
      <DataTable<MetalMast>
        title="Metal List"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        columns={columns}
        data={data}
        rowKey={(row) => row.metalId}
        isLoading={isLoading}
        error={error instanceof Error ? error.message : null}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search metals..."
        onEdit={allowed.edit ? openEdit : undefined}
      />
      {form.open && (
        <MasterDialog
          key={form.version}
          recordLabel="Metal"
          fields={metalFields}
          defaultValues={editing ?? { active: true }}
          editingName={editing?.metalName}
          onSubmit={handleSubmit}
          onClose={form.close}
          onOpenRecords={() => void refetch()}
          onNew={allowed.add ? openCreate : undefined}
          isSubmitting={createMetal.isPending || updateMetal.isPending}
          formError={createMetal.error?.message ?? updateMetal.error?.message}
        />
      )}
    </>
  );
}
