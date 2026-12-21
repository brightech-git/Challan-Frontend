"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Checkbox, Field, Input, Stack, Text } from "@chakra-ui/react";
import { DynamicForm, type FieldConfig, type FormValues } from "@/components/form";
import { AddNewButton, MasterDialogFrame, StatusBadge, useMasterDialog } from "@/components/master";
import { DataTable } from "@/components/table";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { useMenuAccess, useStateMasters } from "@/hooks";
import { companyDetailsService, type CompanyDetailsRow } from "@/services/companyDetailsService";
import { getErrorMessage, toast } from "@/lib/toast";

const textFields = [
  ["companyId", "Company ID", 3], ["companyName", "Company Name", 50], ["costId", "Cost ID", 100],
  ["address1", "Address 1", 50], ["address2", "Address 2", 50], ["address3", "Address 3", 50], ["address4", "Address 4", 50],
  ["area", "Area", 255], ["city", "City", 255], ["areaCode", "Pincode", 10], ["phone", "Phone", 15],
  ["email", "Email", 50], ["localTaxNo", "Local Tax No", 30], ["cstNo", "CST No", 30], ["tinNo", "TIN No", 30],
  ["cinNo", "CIN No", 50], ["panNo", "PAN No", 30], ["tdsNo", "TDS No", 30], ["tanNo", "TAN No", 255],
  ["gstNo", "GST No", 30], ["shortKey", "Short Key", 255], ["autoGenerator", "Auto Generator", 255], ["userName", "Login Name", 50],
] as const;

export default function CompanyDetailsPage() {
  const allowed = useMenuAccess("COMPANY_DETAILS");
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ["companyDetails"], queryFn: companyDetailsService.list });
  const states = useStateMasters();
  const form = useMasterDialog<CompanyDetailsRow>();
  const [search, setSearch] = useState("");
  const [logo, setLogo] = useState<File>();
  const [removeLogo, setRemoveLogo] = useState(false);
  const [logoError, setLogoError] = useState("");
  const save = useMutation({ mutationFn: (input: FormValues) => companyDetailsService.save(form.editing?.companyId, input, logo, removeLogo),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: ["companyDetails"] }); form.close(); toast.success("Company details saved"); },
    onError: (error) => toast.error("Could not save company details", getErrorMessage(error)),
  });
  const remove = useMutation({ mutationFn: companyDetailsService.remove,
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: ["companyDetails"] }); toast.success("Company details deleted"); },
    onError: (error) => toast.error("Could not delete company", getErrorMessage(error)),
  });
  const fields: FieldConfig[] = [
    ...textFields.map(([name, label, max]): FieldConfig => {
      const uppercase = name !== "email";
      let schema = z.string().trim().max(max, `Use at most ${max} characters`);
      if (["companyId", "companyName"].includes(name)) schema = schema.min(1, `${label} is required`);
      return { name, label, type: name === "email" ? "email" : "text", required: ["companyId", "companyName"].includes(name),
        disabled: name === "companyId" && !!form.editing, maxLength: max, uppercase, digitsOnly: ["phone", "areaCode"].includes(name),
        schema: schema.refine((value) => name !== "email" || !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email")
          .refine((value) => !["phone", "areaCode"].includes(name) || !value || /^\d+$/.test(value), "Use only digits")
          .refine((value) => name !== "phone" || !value || value.length >= 7, "Enter 7 to 15 digits")
          .transform((value) => uppercase ? value.toUpperCase() : value) };
    }),
    { name: "companyType", label: "Type", type: "select", required: true, options: ["FROM", "TO", "BOTH"].map((value) => ({ value, label: value })), schema: z.enum(["FROM", "TO", "BOTH"]) },
    { name: "stateId", label: "State", type: "select", options: (states.data ?? []).map((state) => ({ value: String(Number(state.stateCode)), label: state.stateName })) },
    { name: "displayOrder", label: "Display Order", type: "number", schema: z.coerce.number().int().min(0).max(2147483647) },
    { name: "password", label: "Password", type: "password", schema: z.string().max(100), helperText: "Leave blank when editing to keep the existing password" },
    { name: "active", label: "Active", type: "checkbox" },
  ];
  const defaults = Object.fromEntries(fields.map((field) => [field.name, field.name === "password" ? "" : form.editing?.[field.name] ?? (field.name === "companyType" ? "BOTH" : field.name === "displayOrder" ? 0 : field.name === "active" ? true : "")]));
  if (defaults.stateId !== "") defaults.stateId = String(defaults.stateId);
  const start = (row?: CompanyDetailsRow) => { save.reset(); setLogo(undefined); setRemoveLogo(false); setLogoError(""); if (row) form.edit(row); else form.create(); };
  const submit = async (values: FormValues) => {
    if (logoError) return;
    const input = { ...values, stateId: values.stateId ? Number(values.stateId) : null };
    if (form.editing && !values.password) delete (input as FormValues).password;
    try { await save.mutateAsync(input); } catch { /* Keep the dialog open for corrections. */ }
  };
  return <>
    {allowed.add && <AddNewButton onClick={() => start()} />}
    <DataTable title="Company Details" columns={[
      { key: "logoUrl", header: "Logo", render: (row: CompanyDetailsRow) => row.logoUrl
        ? <img src={`${process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? ""}${row.logoUrl}`} alt="logo" style={{ width: 36, height: 36, objectFit: "contain", borderRadius: 4 }} />
        : <span style={{ color: "var(--chakra-colors-fg-muted)" }}>—</span> },
      ...textFields.map(([key, header]) => ({ key, header })), { key: "companyType", header: "Type" }, { key: "active", header: "Active", render: (row: CompanyDetailsRow) => <StatusBadge active={row.active} /> }]}
      data={query.data?.filter((row) => textFields.some(([key]) => String(row[key] ?? "").toLowerCase().includes(search.toLowerCase())))} rowKey={(row) => row.companyId}
      isLoading={query.isLoading} error={query.error?.message} searchValue={search} onSearchChange={setSearch} onRefresh={() => void query.refetch()} isRefreshing={query.isFetching}
      onEdit={allowed.edit ? start : undefined} extraActions={allowed.del ? (row) => <ConfirmDelete title={`Delete ${row.companyName}?`} description="This permanently deletes the company details and its logo." onConfirm={() => remove.mutateAsync(row.companyId)} /> : undefined} />
    {form.open && <MasterDialogFrame key={form.version} recordLabel="Company Details" columns={2} maxWidth="960px" editingName={form.editing?.companyName}
      onClose={form.close} onNew={allowed.add ? () => start() : undefined} onOpenRecords={() => void query.refetch()} isSubmitting={save.isPending} saveDisabled={!!logoError}>
      {(formId) => <Stack gap={3}>
        <DynamicForm id={formId} columns={2} layout="horizontal" labelWidth="140px" fields={fields} defaultValues={defaults} hideActions onSubmit={submit} isSubmitting={save.isPending} formError={save.error?.message} />
        <Field.Root invalid={!!logoError}><Field.Label>Company logo (PNG, JPG, WEBP; up to 5 MB)</Field.Label><Input type="file" accept="image/png,image/jpeg,image/webp" disabled={save.isPending} onChange={(event) => {
          const file = event.target.files?.[0]; setLogo(undefined); setLogoError(""); if (!file) return;
          if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) { setLogoError("Choose a PNG, JPG or WEBP image up to 5 MB."); return; }
          setLogo(file); setRemoveLogo(false);
        }} /><Field.ErrorText>{logoError}</Field.ErrorText></Field.Root>
        {form.editing?.logoUrl && <><Text fontSize="xs">Current logo: {form.editing.logoUrl}</Text><Checkbox.Root checked={removeLogo} disabled={save.isPending || !!logo} onCheckedChange={({ checked }) => setRemoveLogo(!!checked)}><Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label>Remove existing logo</Checkbox.Label></Checkbox.Root></>}
      </Stack>}
    </MasterDialogFrame>}
  </>;
}
