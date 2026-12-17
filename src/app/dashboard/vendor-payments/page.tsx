"use client";

import { useMemo, useState } from "react";
import { Badge, Button, Field, HStack, Input, NativeSelect } from "@chakra-ui/react";
import { z } from "zod";
import { localDateString, todayDateRange } from "@/lib/date";
import { FieldConfig, FormValues, type SelectOption } from "@/components/form";
import { AddNewButton, MasterDialog, useMasterDialog } from "@/components/master";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { useAccountDetails, useDeleteVendorPayment, useMenuAccess, useSaveVendorPayment, useVendorPayments } from "@/hooks";
import {
  PAYMENT_MODES,
  PAYMENT_STATUSES,
  type AccountDetails,
  type PaymentStatus,
  type VendorPayment,
  type VendorPaymentFilters,
} from "@/types";

const statusColors: Record<PaymentStatus, string> = {
  Pending: "orange",
  Success: "green",
  Failed: "red",
  Cancelled: "gray",
};

const toOptions = (values: readonly string[]): SelectOption[] =>
  values.map((value) => ({ label: value, value }));

const formatAmount = (amount: number) =>
  amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);

/**
 * Payments store only numeric ids, and the names live on the account rows, so
 * list each id once. Differing names under one id are all shown.
 */
function partyNames(accounts: AccountDetails[] | undefined) {
  const names = new Map<number, Set<string>>();
  for (const { partyId, partyName } of accounts ?? []) {
    names.set(partyId, (names.get(partyId) ?? new Set()).add(partyName));
  }
  return new Map([...names].map(([id, set]) => [id, [...set].join(" / ")]));
}

const partyOptions = (names: Map<number, string>) =>
  [...names].map(([id, name]) => ({ label: `${id} - ${name}`, value: String(id) }));

/** Parties with an active account, plus the one already on the payment being edited. */
function formOptions(accounts: AccountDetails[] | undefined, currentId?: number) {
  const names = partyNames(accounts?.filter((row) => row.active || row.partyId === currentId));
  if (currentId != null && !names.has(currentId)) names.set(currentId, "(no account details)");
  return partyOptions(names);
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}) {
  return (
    <Field.Root width={{ base: "full", sm: "190px" }}>
      <Field.Label fontSize="xs">{label}</Field.Label>
      <NativeSelect.Root size="sm">
        <NativeSelect.Field value={value ?? ""} onChange={(event) => onChange(event.target.value)}>
          <option value="">All</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </NativeSelect.Field>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
    </Field.Root>
  );
}

export default function VendorPaymentsPage() {
  const [filters, setFilters] = useState<VendorPaymentFilters>(todayDateRange);
  const form = useMasterDialog<VendorPayment>();
  const { editing } = form;

  const allowed = useMenuAccess("VENDOR_PAYMENTS");
  const { data, isLoading, error, refetch, isFetching } = useVendorPayments(filters);
  const companyAccounts = useAccountDetails("company");
  const vendorAccounts = useAccountDetails("vendor");
  const savePayment = useSaveVendorPayment();
  const deletePayment = useDeleteVendorPayment();

  const companies = useMemo(() => partyNames(companyAccounts.data), [companyAccounts.data]);
  const vendors = useMemo(() => partyNames(vendorAccounts.data), [vendorAccounts.data]);
  const accountsLoading = companyAccounts.isLoading || vendorAccounts.isLoading;
  const accountsError = companyAccounts.error ?? vendorAccounts.error;

  const setFilter = (key: keyof VendorPaymentFilters) => (value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const hasFilters = Object.values(filters).some(Boolean);

  const companyOptions = formOptions(companyAccounts.data, editing?.companyId);
  const vendorOptions = formOptions(vendorAccounts.data, editing?.vendorId);

  const fields: FieldConfig[] = [
    {
      name: "companyId",
      label: "Company",
      type: "select",
      required: true,
      options: companyOptions,
      helperText: companyOptions.length ? undefined : "Add an active account in Company Account Details first.",
    },
    {
      name: "vendorId",
      label: "Vendor",
      type: "select",
      required: true,
      options: vendorOptions,
      helperText: vendorOptions.length ? undefined : "Add an active account in Vendor Account Details first.",
    },
    {
      name: "amount",
      label: "Amount (₹)",
      type: "text",
      required: true,
      schema: z
        .string()
        .trim()
        .regex(/^\d{1,16}(\.\d{1,2})?$/, "Enter an amount with at most 2 decimals")
        .refine((value) => Number(value) > 0, "Amount must be more than 0"),
    },
    { name: "paymentDate", label: "Payment Date", type: "date", required: true },
    {
      name: "paymentMode",
      label: "Payment Mode",
      type: "select",
      required: true,
      options: toOptions([...new Set([...PAYMENT_MODES, ...(editing ? [editing.paymentMode] : [])])]),
    },
    { name: "paymentStatus", label: "Status", type: "select", required: true, options: toOptions(PAYMENT_STATUSES) },
    { name: "transactionRefNo", label: "Transaction Ref No", type: "text", schema: optionalText(50) },
    { name: "chequeNo", label: "Cheque No", type: "text", schema: optionalText(20) },
    { name: "invoiceNo", label: "Invoice No", type: "text", colSpan: 2, schema: optionalText(50) },
    { name: "remarks", label: "Remarks", type: "textarea", colSpan: 2, schema: optionalText(250) },
  ];

  const columns: ColumnConfig<VendorPayment>[] = [
    { key: "sno", header: "No" },
    {
      key: "paymentDate",
      header: "Date",
      render: (row) => row.paymentDate.split("-").reverse().join("-"),
    },
    { key: "vendorId", header: "Vendor", render: (row) => vendors.get(row.vendorId) ?? `ID ${row.vendorId}` },
    { key: "companyId", header: "Company", render: (row) => companies.get(row.companyId) ?? `ID ${row.companyId}` },
    { key: "amount", header: "Amount (₹)", align: "right", render: (row) => formatAmount(row.amount) },
    { key: "paymentMode", header: "Mode" },
    {
      key: "paymentStatus",
      header: "Status",
      render: (row) => (
        <Badge colorPalette={statusColors[row.paymentStatus] ?? "gray"}>{row.paymentStatus}</Badge>
      ),
    },
    { key: "invoiceNo", header: "Invoice No" },
    {
      key: "reference",
      header: "Ref / Cheque No",
      render: (row) => [row.transactionRefNo, row.chequeNo].filter(Boolean).join(" / "),
    },
    { key: "remarks", header: "Remarks" },
  ];

  const openEdit = (payment: VendorPayment) => {
    savePayment.reset();
    form.edit(payment);
  };

  const openCreate = () => {
    savePayment.reset();
    form.create();
  };

  const handleSubmit = (values: FormValues) => {
    const optional = (name: string) => String(values[name] ?? "") || null;
    savePayment.mutate(
      {
        sno: editing?.sno,
        input: {
          companyId: Number(values.companyId),
          vendorId: Number(values.vendorId),
          amount: String(values.amount),
          paymentDate: String(values.paymentDate),
          paymentMode: String(values.paymentMode),
          paymentStatus: values.paymentStatus as PaymentStatus,
          transactionRefNo: optional("transactionRefNo"),
          chequeNo: optional("chequeNo"),
          invoiceNo: optional("invoiceNo"),
          remarks: optional("remarks"),
        },
      },
      { onSuccess: form.close }
    );
  };

  return (
    <>
      {allowed.add && <AddNewButton onClick={openCreate} />}
      <HStack gap={3} mb={4} flexWrap="wrap" align="flex-end">
        <FilterSelect label="Vendor" value={filters.vendorId} options={partyOptions(vendors)} onChange={setFilter("vendorId")} />
        <FilterSelect label="Company" value={filters.companyId} options={partyOptions(companies)} onChange={setFilter("companyId")} />
        <FilterSelect label="Status" value={filters.paymentStatus} options={toOptions(PAYMENT_STATUSES)} onChange={setFilter("paymentStatus")} />
        <Field.Root width={{ base: "calc(50% - 6px)", sm: "150px" }}>
          <Field.Label fontSize="xs">From date</Field.Label>
          <Input size="sm" type="date" max={filters.toDate} value={filters.fromDate ?? ""} onChange={(event) => setFilter("fromDate")(event.target.value)} />
        </Field.Root>
        <Field.Root width={{ base: "calc(50% - 6px)", sm: "150px" }}>
          <Field.Label fontSize="xs">To date</Field.Label>
          <Input size="sm" type="date" min={filters.fromDate} value={filters.toDate ?? ""} onChange={(event) => setFilter("toDate")(event.target.value)} />
        </Field.Root>
        {hasFilters && <Button size="sm" variant="ghost" onClick={() => setFilters(todayDateRange())}>Reset filters</Button>}
      </HStack>

      <DataTable<VendorPayment>
        title="Payment List"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        columns={columns}
        data={data}
        rowKey={(row) => row.sno}
        isLoading={isLoading}
        error={error?.message}
        emptyMessage={hasFilters ? "No payments match these filters." : "No payments yet."}
        searchValue={filters.search ?? ""}
        onSearchChange={setFilter("search")}
        searchPlaceholder="Search payments..."
        onEdit={allowed.edit ? openEdit : undefined}
        extraActions={
          allowed.del
            ? (row) => (
                <ConfirmDelete
                  title="Delete this payment?"
                  description={`Payment ${row.sno} of ₹${formatAmount(row.amount)} to ${vendors.get(row.vendorId) ?? `vendor ${row.vendorId}`} will be permanently deleted. To keep the record, set its status to Cancelled instead.`}
                  onConfirm={() => deletePayment.mutateAsync(row.sno)}
                />
              )
            : undefined
        }
      />
      {form.open && (
        <MasterDialog
          key={form.version}
          recordLabel="Vendor Payment"
          columns={2}
          fields={fields}
          defaultValues={
            editing
              ? {
                  ...editing,
                  companyId: String(editing.companyId),
                  vendorId: String(editing.vendorId),
                  amount: String(editing.amount),
                }
              : { paymentDate: localDateString(), paymentStatus: "Pending" }
          }
          editingName={editing ? `No ${editing.sno}` : undefined}
          onSubmit={handleSubmit}
          onClose={form.close}
          onOpenRecords={() => void refetch()}
          onNew={allowed.add ? openCreate : undefined}
          isSubmitting={savePayment.isPending}
          formLoading={accountsLoading}
          formError={
            savePayment.error?.message ??
            (accountsError && `Could not load companies and vendors. ${accountsError.message}`)
          }
        />
      )}
    </>
  );
}
