"use client";

import { useMemo, useState } from "react";
import { Badge, Button, Field, HStack, Input, NativeSelect, Text } from "@chakra-ui/react";
import { z } from "zod";
import { localDateString, todayDateRange } from "@/lib/date";
import { partyIdSchema } from "@/lib/accountValidation";
import { DynamicForm, FieldConfig, FormValues, type SelectOption } from "@/components/form";
import { AddNewButton, MasterDialogFrame, useMasterDialog } from "@/components/master";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { BulkPaymentDialog } from "./BulkPaymentDialog";
import { CancelPaymentButton } from "./CancelPaymentButton";
import { PrintTransferButton } from "./PrintTransferButton";
import { SendTransferButton } from "./SendTransferButton";
import { useAccountDetails, useMenuAccess, useSaveVendorPayment, useVendorPayments } from "@/hooks";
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
 * Payments store string codes, and the names live on the account rows, so
 * list each id once. Differing names under one id are all shown.
 */
function partyNames(accounts: AccountDetails[] | undefined) {
  const names = new Map<string, Set<string>>();
  for (const { partyId, partyName } of accounts ?? []) {
    names.set(partyId, (names.get(partyId) ?? new Set()).add(partyName));
  }
  return new Map([...names].map(([id, set]) => [id, [...set].join(" / ")]));
}

const partyOptions = (names: Map<string, string>) =>
  [...names].map(([id, name]) => ({ label: `${id} - ${name}`, value: String(id) }));

/** Parties with an active account, plus the one already on the payment being edited. */
function formOptions(accounts: AccountDetails[] | undefined, currentId?: string) {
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
    <Field.Root flex="1 1 135px" minW="120px" maxW="190px" gap={1}>
      <Field.Label fontSize="xs">{label}</Field.Label>
      <NativeSelect.Root size="sm">
        <NativeSelect.Field height="30px" fontSize="xs" value={value ?? ""} onChange={(event) => onChange(event.target.value)}>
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

  const companies = useMemo(() => partyNames(companyAccounts.data), [companyAccounts.data]);
  const vendors = useMemo(() => partyNames(vendorAccounts.data), [vendorAccounts.data]);
  const accountsLoading = companyAccounts.isLoading || vendorAccounts.isLoading;
  const accountsError = companyAccounts.error ?? vendorAccounts.error;
  const groups = useMemo(() => {
    const grouped = new Map<string, VendorPayment[]>();
    for (const payment of data ?? []) {
      const key = payment.uniqueKey?.trim() || `Payment #${payment.sno}`;
      const entries = grouped.get(key) ?? [];
      entries.push(payment);
      grouped.set(key, entries);
    }
    return [...grouped].map(([key, entries]) => ({ key, entries }));
  }, [data]);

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
      schema: partyIdSchema("Company ID"),
      helperText: companyOptions.length ? undefined : "Add an active account in Company Account Details first.",
    },
    {
      name: "vendorId",
      label: "Vendor",
      type: "select",
      required: true,
      options: vendorOptions,
      schema: partyIdSchema("Vendor ID"),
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
    { key: "billNo", header: "Bill No." },
    { key: "companyName", header: "Company Name", exportValue: (row) => row.companyName ?? companies.get(row.companyId) ?? row.companyId,
      render: (row) => row.companyName ?? companies.get(row.companyId) ?? `ID ${row.companyId}` },
    { key: "vendorName", header: "Vendor Name", exportValue: (row) => row.vendorName ?? vendors.get(row.vendorId) ?? row.vendorId,
      render: (row) => row.vendorName ?? vendors.get(row.vendorId) ?? `ID ${row.vendorId}` },
    { key: "amount", header: "Amount (₹)", align: "right", render: (row) => formatAmount(row.amount) },
    { key: "chequeNo", header: "Cheque No." },
    {
      key: "paymentStatus",
      header: "Status",
      render: (row) => <Badge colorPalette={statusColors[row.paymentStatus] ?? "gray"}>{row.paymentStatus}</Badge>,
    },
    { key: "paymentDate", header: "Date", render: (row) => row.paymentDate.split("-").reverse().join("-") },
    { key: "sno", header: "Payment No." },
    { key: "companyId", header: "Company ID" },
    { key: "vendorId", header: "Vendor ID" },
    { key: "paymentMode", header: "Mode" },
    { key: "invoiceNo", header: "Invoice No" },
    { key: "transactionRefNo", header: "Transaction Ref No" },
    { key: "remarks", header: "Remarks" },
    { key: "vendorAccountNo", header: "Vendor Account" },
    { key: "vendorBankName", header: "Vendor Bank" },
    { key: "vendorBranchName", header: "Vendor Branch" },
    { key: "vendorIfscNo", header: "Vendor IFSC" },
    { key: "vendorAccountSno", header: "Vendor Account SNO" },
    { key: "vendorPaymentMode", header: "Vendor Payment Mode" },
    { key: "billStatus", header: "Bill Status" },
    { key: "cancelDate", header: "Cancel Date" },
    { key: "cancelTime", header: "Cancel Time" },
    { key: "cancelOper", header: "Cancel Operator" },
    { key: "cancelRemarks", header: "Cancel Remarks" },
    { key: "createdAt", header: "Created At" },
    { key: "updatedAt", header: "Updated At" },
  ];

  const openCreate = () => {
    savePayment.reset();
    form.create();
  };

  const handleSubmit = (values: FormValues) => {
    const optional = (name: "transactionRefNo" | "chequeNo" | "invoiceNo" | "remarks") =>
      name in values ? String(values[name] ?? "") || null : editing?.[name] ?? null;
    savePayment.mutate(
      {
        sno: editing?.sno,
        input: {
          companyId: String(values.companyId),
          vendorId: String(values.vendorId),
          amount: String(values.amount),
          paymentDate: String(values.paymentDate ?? editing?.paymentDate ?? localDateString()),
          paymentMode: String(values.paymentMode ?? editing?.paymentMode ?? "Cheque"),
          paymentStatus: (values.paymentStatus ?? editing?.paymentStatus ?? "Pending") as PaymentStatus,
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
      <HStack gap={2} rowGap={2} mb={3} flexWrap="wrap" align="flex-end" width="100%">
        <FilterSelect label="Vendor" value={filters.vendorId} options={partyOptions(vendors)} onChange={setFilter("vendorId")} />
        <FilterSelect label="Company" value={filters.companyId} options={partyOptions(companies)} onChange={setFilter("companyId")} />
        <FilterSelect label="Status" value={filters.paymentStatus} options={toOptions(PAYMENT_STATUSES)} onChange={setFilter("paymentStatus")} />
        <Field.Root flex="1 1 140px" minW="135px" maxW="155px" gap={1}>
          <Field.Label fontSize="xs">From date</Field.Label>
          <Input size="sm" height="30px" fontSize="xs" type="date" max={filters.toDate} value={filters.fromDate ?? ""} onChange={(event) => setFilter("fromDate")(event.target.value)} />
        </Field.Root>
        <Field.Root flex="1 1 140px" minW="135px" maxW="155px" gap={1}>
          <Field.Label fontSize="xs">To date</Field.Label>
          <Input size="sm" height="30px" fontSize="xs" type="date" min={filters.fromDate} value={filters.toDate ?? ""} onChange={(event) => setFilter("toDate")(event.target.value)} />
        </Field.Root>
        <Field.Root flex="2 1 180px" minW="180px" gap={1}><Field.Label fontSize="xs">Search payments</Field.Label>
          <Input size="sm" height="30px" fontSize="xs" value={filters.search ?? ""} onChange={(event) => setFilter("search")(event.target.value)} placeholder="Search payments..." />
        </Field.Root>
        {hasFilters && <Button size="sm" height="30px" fontSize="xs" px={2} flexShrink={0} variant="ghost" onClick={() => setFilters(todayDateRange())}>Reset filters</Button>}
      </HStack>

      {filters.fromDate && filters.toDate && filters.fromDate > filters.toDate && <Text role="alert" color="fg.error" mb={3}>From date must be on or before To date.</Text>}
      <DataTable<VendorPayment>
        title="Payment List"
        rowBackground={(row) => row.paymentStatus === "Cancelled" ? "red.subtle" : undefined}
        groupBy={(row) => row.uniqueKey?.trim() || `Payment #${row.sno}`}
        groupLabel={(row) => row.billNo || "—"}
        groupActions={(entries) => entries[0]?.uniqueKey ? <HStack gap={1}>
          {allowed.print && entries.every((row) => row.paymentStatus !== "Cancelled" && row.billStatus !== "Y") && <PrintTransferButton uniqueKey={entries[0].uniqueKey} />}
          {allowed.print && entries.every((row) => row.paymentStatus !== "Cancelled" && row.billStatus !== "Y") && <SendTransferButton uniqueKey={entries[0].uniqueKey} companyName={entries[0].companyName || companies.get(entries[0].companyId)} />}
          {allowed.edit && entries.some((row) => row.paymentStatus !== "Cancelled") && <CancelPaymentButton target={{ uniqueKey: entries[0].uniqueKey }} />}
        </HStack> : null}
        groupTotals={(entries) => ({ amount: formatAmount(entries.reduce((sum, payment) => sum + Number(payment.amount), 0)) })}
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        columns={columns}
        data={groups.flatMap((group) => group.entries)}
        rowKey={(row) => row.sno}
        isLoading={isLoading}
        error={error?.message}
        emptyMessage={hasFilters ? "No payments match these filters." : "No payments yet."}
      />
      {form.open && !editing && <BulkPaymentDialog key={form.version} companies={companyOptions} vendors={vendorOptions}
        canPrint={allowed.print}
        loading={accountsLoading} loadError={accountsError?.message} onClose={form.close} onNew={openCreate}
        onRefresh={() => void refetch()} />}
      {form.open && editing && (
        <MasterDialogFrame
          key={form.version}
          recordLabel="Vendor Payment"
          columns={2}
          editingName={editing ? `No ${editing.sno}` : undefined}
          onClose={form.close}
          onOpenRecords={() => void refetch()}
          onNew={allowed.add ? openCreate : undefined}
          isSubmitting={savePayment.isPending}
          saveDisabled={accountsLoading || !!accountsError}
        >
          {(formId) => <DynamicForm id={formId} columns={3} hideActions
            fields={["companyId", "vendorId", "chequeNo", "amount"].map((name) => ({
              ...fields.find((field) => field.name === name)!,
              colSpan: name === "amount" ? 3 : 1,
            }))}
            defaultValues={{ companyId: editing.companyId, vendorId: editing.vendorId,
              chequeNo: editing.chequeNo ?? "", amount: String(editing.amount) }}
            onSubmit={handleSubmit} isSubmitting={savePayment.isPending}
            formError={savePayment.error?.message ?? accountsError?.message} />}
        </MasterDialogFrame>
      )}
    </>
  );
}
