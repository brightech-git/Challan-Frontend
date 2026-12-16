"use client";

import { useState } from "react";
import { FieldConfig, FormValues } from "@/components/form";
import { MasterLayout, useMasterForm } from "@/components/master";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { useMenuAccess } from "@/hooks";
import { useCopyLabels, type CopyLabel } from "@/hooks/useCopyLabels";
import { toast } from "@/lib/toast";

const fields: FieldConfig[] = [{ name: "name", label: "Copy Label", type: "text", required: true }];

const columns: ColumnConfig<CopyLabel>[] = [{ key: "name", header: "Copy Label" }];

const STORAGE_ERROR = "Could not save labels to browser storage.";

export default function CopyLabelsPage() {
  const { labels, saveLabels } = useCopyLabels();
  const allowed = useMenuAccess("COPY_LABELS");
  const form = useMasterForm<CopyLabel>();
  const { editing } = form;
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const term = search.trim().toLowerCase();

  const exit = () => {
    setError(null);
    form.reset();
  };

  const handleSubmit = (values: FormValues) => {
    const name = String(values.name).trim();
    if (!name) return setError("Enter a copy label.");
    if (labels.some((label) => label.id !== editing?.id && label.name.toLowerCase() === name.toLowerCase())) {
      return setError("This copy label already exists.");
    }
    try {
      saveLabels(
        editing
          ? labels.map((label) => (label.id === editing.id ? { ...label, name } : label))
          : [...labels, { id: crypto.randomUUID(), name }]
      );
    } catch {
      return setError(STORAGE_ERROR);
    }
    toast.success(editing ? "Copy label updated" : "Copy label added", name);
    exit();
  };

  const handleDelete = async (row: CopyLabel) => {
    try {
      saveLabels(labels.filter((label) => label.id !== row.id));
    } catch (cause) {
      toast.error("Couldn't delete", STORAGE_ERROR);
      throw cause;
    }
    if (editing?.id === row.id) exit();
  };

  return (
    <MasterLayout
      title="Copy Label"
      version={form.version}
      fields={fields}
      defaultValues={editing}
      editingName={editing?.name}
      canAdd={allowed.add}
      onSubmit={handleSubmit}
      onExit={exit}
      isSubmitting={false}
      formError={error}
    >
      <DataTable<CopyLabel>
        title="Copy Label List"
        columns={columns}
        data={labels.filter((label) => label.name.toLowerCase().includes(term))}
        rowKey={(row) => row.id}
        emptyMessage={term ? "No copy labels match your search." : "No copy labels yet."}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search copy labels..."
        onEdit={
          allowed.edit
            ? (row) => {
                setError(null);
                form.edit(row);
              }
            : undefined
        }
        extraActions={
          allowed.del
            ? (row) => (
                <ConfirmDelete
                  title={`Delete ${row.name}?`}
                  description="It will no longer be offered when printing challans."
                  onConfirm={() => handleDelete(row)}
                />
              )
            : undefined
        }
      />
    </MasterLayout>
  );
}
