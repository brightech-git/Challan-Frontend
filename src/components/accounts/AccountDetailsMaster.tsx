"use client";

import { useState } from "react";
import { z } from "zod";
import { FieldConfig, FormValues } from "@/components/form";
import { AddNewButton, MasterDialog, StatusBadge, useMasterDialog } from "@/components/master";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { useAccountDetails, useDeleteAccountDetails, useMenuAccess, useSaveAccountDetails } from "@/hooks";
import { PAYMENT_MODES, type AccountDetails, type AccountKind } from "@/types";
import { partyIdSchema } from "@/lib/accountValidation";
import { ACCOUNT_ADDRESS_FIELDS } from "@/lib/accountAddressFields";

const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max, `Use at most ${max} characters`);

/** Company Account Details and Vendor Account Details: the same screen for two tables. */
export function AccountDetailsMaster({
  kind,
  nameSuggestions,
  idSuggestions,
  quickCreate,
  onCreated,
  onClose,
}: {
  kind: AccountKind;
  nameSuggestions?: string[];
  idSuggestions?: string[];
  quickCreate?: boolean;
  onCreated?: (account: AccountDetails) => void;
  onClose?: () => void;
}) {
  const party = kind === "company" ? "Company" : "Vendor";
  const [search, setSearch] = useState("");
  const form = useMasterDialog<AccountDetails>();
  const { editing } = form;

  const allowed = useMenuAccess(kind === "company" ? "COMPANY_ACCOUNTS" : "VENDOR_ACCOUNTS");
  const { data, isLoading, error, refetch, isFetching } = useAccountDetails(kind, search.trim() || undefined);
  const saveAccount = useSaveAccountDetails(kind);
  const deleteAccount = useDeleteAccountDetails(kind);

  const fields: FieldConfig[] = [
    {
      name: "partyId", label: `${party} ID`, type: "text", required: true,
      suggestions: idSuggestions,
      maxLength: 3,
      placeholder: "e.g. BTS or 001",
      helperText: "Required code, up to 3 characters. Numeric codes are padded to 3 digits.",
      schema: partyIdSchema(`${party} ID`),
    },
    {
      name: "partyName",
      label: `${party} Name`,
      type: "text",
      required: true,
      suggestions: nameSuggestions,
      schema: requiredText(`${party} Name`, 150),
    },
    { name: "bankName", label: "Bank Name", type: "text", required: true, schema: requiredText("Bank Name", 100) },
    { name: "branchName", label: "Branch Name", type: "text", required: true, schema: requiredText("Branch Name", 100) },
    { name: "accountNo", label: "Account No", type: "text", required: true, schema: requiredText("Account No", 30) },
    {
      name: "ifscNo",
      label: "IFSC Code",
      type: "text",
      required: true,
      placeholder: "e.g. SBIN0000800",
      schema: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter 4 letters, a 0, then 6 letters or digits"),
    },
    {
      name: "paymentMode",
      label: "Payment Mode",
      type: "select",
      required: true,
      options: [...new Set([...PAYMENT_MODES, ...(editing ? [editing.paymentMode] : [])])].map((mode) => ({
        label: mode,
        value: mode,
      })),
    },
    ...(kind === "company" ? ACCOUNT_ADDRESS_FIELDS.map(([name, label, max]): FieldConfig => ({
      name, label, type: "text", schema: z.string().trim().max(max, `Use at most ${max} characters`),
      maxLength: max,
      ...(name.endsWith("Pincode") ? {
        digitsOnly: true,
        schema: z.string().trim().max(10, "Use at most 10 digits").regex(/^\d*$/, "Pincode must contain only digits"),
      } : {}),
    })) : []),
    { name: "active", label: "Active", type: "checkbox" },
  ];

  const columns: ColumnConfig<AccountDetails>[] = [
    { key: "partyId", header: `${party} ID` },
    { key: "partyName", header: `${party} Name` },
    { key: "bankName", header: "Bank" },
    { key: "branchName", header: "Branch" },
    { key: "accountNo", header: "Account No" },
    { key: "ifscNo", header: "IFSC Code" },
    { key: "paymentMode", header: "Payment Mode" },
    ...(kind === "company" ? ACCOUNT_ADDRESS_FIELDS.map(([key, header]) => ({ key, header })) : []),
    {
      key: "active",
      header: "Active",
      render: (row) => (
        <StatusBadge active={row.active} />
      ),
    },
  ];

  const openEdit = (account: AccountDetails) => {
    saveAccount.reset();
    form.edit(account);
  };

  const openCreate = () => {
    saveAccount.reset();
    form.create();
  };

  const handleSubmit = (values: FormValues) => {
    saveAccount.mutate(
      {
        editing: editing ?? undefined,
        input: {
          partyId: String(values.partyId),
          ...(kind === "company" ? Object.fromEntries(ACCOUNT_ADDRESS_FIELDS.map(([key]) => [key, String(values[key] ?? "").trim() || null])) : {}),
          partyName: String(values.partyName),
          bankName: String(values.bankName),
          branchName: String(values.branchName),
          accountNo: String(values.accountNo),
          ifscNo: String(values.ifscNo),
          paymentMode: kind === "company" ? (editing?.paymentMode || "NEFT") : String(values.paymentMode),
          active: Boolean(values.active),
        },
      },
      { onSuccess: (account) => { form.close(); onCreated?.(account); } }
    );
  };

  return (
    <>
      {!quickCreate && <>
      {allowed.add && <AddNewButton onClick={openCreate} />}
      <DataTable<AccountDetails>
        title="Account List"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        columns={columns}
        data={data}
        rowKey={(row) => row.sno}
        isLoading={isLoading}
        error={error?.message}
        emptyMessage={search.trim() ? "No accounts match your search." : "No accounts yet."}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search accounts..."
        onEdit={allowed.edit ? openEdit : undefined}
        extraActions={
          allowed.del
            ? (row) => (
                <ConfirmDelete
                  title="Delete this account?"
                  description={`${row.partyName}, ${row.bankName} account ${row.accountNo} will be permanently deleted. To keep the record, set it inactive instead.`}
                  onConfirm={() => deleteAccount.mutateAsync(row.sno)}
                />
              )
            : undefined
        }
      />
      </>}
      {(form.open || quickCreate) && (
        <MasterDialog
          key={form.version}
          recordLabel={`${party} Account`}
          columns={kind === "company" ? 2 : 1}
          maxWidth={kind === "company" ? "920px" : undefined}
          labelWidth={kind === "company" ? "145px" : undefined}
          fields={kind === "company" ? fields.filter((field) => field.name !== "paymentMode") : fields}
          defaultValues={editing ?? { active: true }}
          editingName={editing?.partyName}
          onSubmit={handleSubmit}
          onClose={onClose ?? form.close}
          onOpenRecords={() => void refetch()}
          onNew={!quickCreate && allowed.add ? openCreate : undefined}
          isSubmitting={saveAccount.isPending}
          formError={saveAccount.error?.message}
        />
      )}
    </>
  );
}
