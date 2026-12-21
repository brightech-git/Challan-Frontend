"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { DataTable, type ColumnConfig } from "@/components/table";
import type { FieldConfig, FormValues } from "@/components/form";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { AddNewButton, MasterDialog, StatusBadge, useMasterDialog } from "@/components/master";
import { useAuth, useMenuAccess } from "@/hooks";
import { financeMasterService, type FinanceMasterKind, type FinanceMasterRow } from "@/services/financeMasterService";
import { getErrorMessage, toast } from "@/lib/toast";

const textFields = [
  ["costId", "Cost ID", 3], ["costName", "Cost Name", 20], ["add1", "Address 1", 50], ["add2", "Address 2", 40],
  ["city", "City", 40], ["pinCode", "Pincode", 20], ["phone", "Phone", 20], ["email", "Email", 40],
  ["serverName", "Server Name", 30], ["ipAddress", "IP Address", 50], ["hoboFlag", "HOBO Flag", 1],
  ["defCostCode", "Default Cost Code", 1], ["compCode", "Comp Code", 3], ["userId", "Login Name", 10],
  ["salesReturnCostCode", "Sales Return Cost", 3], ["stateCode", "State Code", 2],
  ["alterNativeCostCode", "Alternative Cost", 3], ["stockAcc", "Stock Account", 12], ["companyCode", "Company Code", 10],
] as const;
const flags = [["active", "Active"], ["sameNetwork", "Same Network"], ["purEntAllow", "Purchase Entry"], ["vpnConnectivity", "VPN Connectivity"], ["alterNativeCostCentre", "Alternative Center"]] as const;

export function FinanceMaster({ kind }: { kind: FinanceMasterKind }) {
  const cost = kind === "cost", label = cost ? "Cost Center" : "Expense Type";
  const allowed = useMenuAccess(cost ? "COST_CENTER" : "EXPENSE_TYPES");
  const { user } = useAuth();
  const cache = useQueryClient();
  const key = ["financeMaster", kind, user?.userId];
  const query = useQuery({ queryKey: key, queryFn: () => financeMasterService.list(kind), enabled: !!user });
  const form = useMasterDialog<FinanceMasterRow>();
  const [search, setSearch] = useState("");
  const save = useMutation({ mutationFn: (input: FormValues) => financeMasterService.save(kind, form.editing, input),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: key }); form.close(); toast.success(`${label} saved`); },
    onError: (error) => toast.error(`Could not save ${label}`, getErrorMessage(error)),
  });
  const remove = useMutation({ mutationFn: (row: FinanceMasterRow) => financeMasterService.remove(kind, row),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: key }); toast.success(`${label} deleted`); },
    onError: (error) => toast.error(`Could not delete ${label}`, getErrorMessage(error)),
  });
  const fields: FieldConfig[] = cost ? [
    ...textFields.map(([name, label, max]): FieldConfig => ({ name, label, type: "text", maxLength: max,
      disabled: name === "costId" && !!form.editing, required: name === "costId" || name === "costName",
      uppercase: ["costId", "compCode", "companyCode", "hoboFlag", "defCostCode", "salesReturnCostCode", "alterNativeCostCode"].includes(name),
      digitsOnly: name === "pinCode",
      schema: name === "email" ? z.string().trim().max(max).email("Enter a valid email").or(z.literal(""))
        : z.string().trim().max(max, `Use at most ${max} characters`).refine((value) => !["costId", "costName"].includes(name) || !!value, `${label} is required`)
          .refine((value) => name !== "pinCode" || /^\d*$/.test(value), "Pincode must contain only digits"),
    })),
    { name: "pass", label: "Password", type: "password", schema: z.string().max(10, "Use at most 10 characters"), helperText: form.editing ? "Leave blank to keep the existing password" : "Optional connection password" },
    ...([['portNumber', 'Port Number', 9999], ['cityCode', 'City Code', 2147483647], ['displayOrder', 'Display Order', 2147483647]] as const).map(([name, label, max]): FieldConfig => ({ name, label, type: "number", schema: z.coerce.number().int().min(name === "portNumber" ? 0 : -2147483648).max(max) })),
    ...flags.map(([name, label]): FieldConfig => ({ name, label, type: "select", options: [{ value: "Y", label: name === "active" ? "Active" : "Yes" }, { value: "N", label: name === "active" ? "Inactive" : "No" }], schema: z.enum(["Y", "N"]) })),
  ] : [
    { name: "expenseType", label: "Expense Type", type: "text", required: true, maxLength: 100, schema: z.string().trim().min(1, "Expense type is required").max(100) },
    ...(form.editing ? [{ name: "active", label: "Active", type: "checkbox" } as FieldConfig] : []),
  ];
  const defaults = Object.fromEntries(fields.map((field) => [field.name, field.name === "pass" ? "" : form.editing?.[field.name]
    ?? (field.type === "number" ? 0 : field.type === "checkbox" ? true : field.type === "select" ? field.name === "active" ? "Y" : "N" : "")]));
  const columns: ColumnConfig<FinanceMasterRow>[] = cost ? [
    ...textFields.map(([key, header]) => ({ key, header })),
    ...["portNumber", "cityCode", "displayOrder"].map((key) => ({ key, header: fields.find((field) => field.name === key)!.label })),
    ...flags.map(([key, header]) => ({ key, header, ...(key === "active" ? { render: (row: FinanceMasterRow) => <StatusBadge active={row.active === "Y"} /> } : {}) })),
  ] : [{ key: "expenseTypeId", header: "ID" }, { key: "expenseType", header: "Expense Type" }, { key: "active", header: "Active", render: (row) => <StatusBadge active={row.active === true} /> }];
  const submit = async (values: FormValues) => {
    const input = { ...values };
    if (cost) {
      for (const field of fields) if (field.uppercase) input[field.name] = String(input[field.name] ?? "").toUpperCase();
      if (form.editing && !input.pass) delete input.pass;
    }
    try { await save.mutateAsync(input); } catch { /* Error remains in dialog. */ }
  };
  const create = () => { save.reset(); form.create(); };
  return <>
    {allowed.add && <AddNewButton onClick={create} />}
    <DataTable title={label + " List"} columns={columns} data={query.data?.filter((row) => Object.entries(row).some(([key, value]) => key !== "pass" && String(value ?? "").toLowerCase().includes(search.toLowerCase())))}
      rowKey={(row) => cost ? row.costId! : row.expenseTypeId!} isLoading={query.isLoading} error={query.error?.message}
      searchValue={search} onSearchChange={setSearch} onRefresh={() => void query.refetch()} isRefreshing={query.isFetching}
      onEdit={allowed.edit ? (row) => { save.reset(); form.edit(row); } : undefined}
      extraActions={allowed.del ? (row) => <ConfirmDelete title={`Delete ${cost ? row.costName : row.expenseType}?`}
        description={cost ? "Cost centers in use cannot be deleted. You can set them inactive instead." : "This deactivates the expense type and removes it from the active list."} onConfirm={() => remove.mutateAsync(row)} /> : undefined} />
    {form.open && <MasterDialog key={form.version} recordLabel={label} columns={cost ? 2 : 1} maxWidth={cost ? "920px" : undefined} labelWidth={cost ? "145px" : undefined}
      fields={fields} defaultValues={defaults} editingName={cost ? form.editing?.costName : form.editing?.expenseType} onSubmit={submit}
      onClose={form.close} onNew={allowed.add ? create : undefined} onOpenRecords={() => void query.refetch()} isSubmitting={save.isPending} formError={save.error?.message} />}
  </>;
}
