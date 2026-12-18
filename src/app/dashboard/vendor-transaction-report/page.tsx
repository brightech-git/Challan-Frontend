"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Box, Button, Field, HStack, Input, NativeSelect, Text } from "@chakra-ui/react";
import { DataTable, type ColumnConfig } from "@/components/table";
import { PAYMENT_STATUSES } from "@/types";
import type { VendorTransactionFilters, VendorTransactionRow } from "@/types/vendorTransactionReport";
import { vendorTransactionReportService } from "@/services/vendorTransactionReportService";
import { todayDateRange } from "@/lib/date";

const fields = [
  ["companyId", "Company ID", "text"],
  ["vendorId", "Vendor ID", "text"],
  ["chequeNo", "Cheque number", "text"],
  ["fromDate", "From date", "date"],
  ["toDate", "To date", "date"],
] as const;

const columnLabels: [keyof VendorTransactionRow, string][] = [
  ["paymentSno", "Payment No."], ["paymentDate", "Payment date"],
  ["companyId", "Company ID"], ["companyName", "Company"],
  ["vendorId", "Vendor ID"], ["vendorName", "Vendor"], ["amount", "Amount (INR)"],
  ["paymentMode", "Payment mode"], ["paymentStatus", "Status"],
  ["transactionRefNo", "Transaction reference"], ["chequeNo", "Cheque No."],
  ["invoiceNo", "Invoice No."], ["remarks", "Remarks"],
  ["uniqueKey", "Unique key"], ["billStatus", "Bill status"],
  ["cancelDate", "Cancel date"], ["cancelTime", "Cancel time"],
  ["cancelOper", "Cancelled by (operator ID)"], ["cancelRemarks", "Cancel remarks"],
  ["vendorAccountSno", "Vendor account No."], ["vendorAccountNo", "Vendor bank account"],
  ["vendorBankName", "Vendor bank"], ["vendorBranchName", "Vendor branch"],
  ["vendorIfscNo", "Vendor IFSC"], ["companyAccountSno", "Company account No."],
  ["companyAccountNo", "Company bank account"], ["companyBankName", "Company bank"],
  ["companyBranchName", "Company branch"], ["companyIfscNo", "Company IFSC"],
];

const columns: ColumnConfig<VendorTransactionRow>[] = columnLabels.map(([key, header]) => ({
  key, header,
  align: key === "amount" ? "right" : "left",
  render: (row) => row[key] == null || row[key] === "" ? "—"
    : key === "amount" ? Number(row.amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : String(row[key]),
}));

export default function VendorTransactionReportPage() {
  const [draft, setDraft] = useState<VendorTransactionFilters>(todayDateRange);
  const [filters, setFilters] = useState<VendorTransactionFilters>(() => ({ ...draft }));
  const invalidDates = !!(draft.fromDate && draft.toDate && draft.fromDate > draft.toDate);
  const report = useQuery({
    queryKey: ["vendorTransactionReport", filters],
    queryFn: ({ signal }) => vendorTransactionReportService.getAll(filters, signal),
  });
  const apply = (event: FormEvent) => {
    event.preventDefault();
    if (!invalidDates) setFilters({ ...draft });
  };

  return (
    <>
      <Box asChild borderWidth="1px" borderRadius="xl" bg="bg.panel" p={4} mb={4}>
        <form onSubmit={apply}>
          <HStack gap={3} align="flex-end" flexWrap="wrap">
            {fields.map(([key, label, type]) => (
              <Field.Root key={key} width={{ base: "full", sm: "180px" }} invalid={type === "date" && invalidDates}>
                <Field.Label fontSize="xs">{label}</Field.Label>
                <Input size="sm" type={type} value={draft[key] ?? ""}
                  placeholder={type === "text" ? "All" : undefined}
                  onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))} />
              </Field.Root>
            ))}
            <Field.Root width={{ base: "full", sm: "180px" }}>
              <Field.Label fontSize="xs">Payment status</Field.Label>
              <NativeSelect.Root size="sm">
                <NativeSelect.Field value={draft.paymentStatus ?? ""}
                  onChange={(event) => setDraft((current) => ({ ...current, paymentStatus: event.target.value }))}>
                  <option value="">All statuses</option>
                  {PAYMENT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Field.Root>
            <Button size="sm" type="submit" disabled={invalidDates}>Apply filters</Button>
            <Button size="sm" variant="outline" type="button" onClick={() => { const defaults = todayDateRange(); setDraft(defaults); setFilters(defaults); }}>Reset</Button>
          </HStack>
          {invalidDates && <Text mt={2} color="red.600" role="alert">From date must be on or before To date.</Text>}
        </form>
      </Box>
      <Text fontSize="sm" color="fg.muted" mb={3}>Each row shows a payment and its linked bank accounts. A payment may appear more than once when multiple accounts match.</Text>
      <DataTable<VendorTransactionRow>
        title="Vendor Transaction Report"
        columns={columns}
        data={report.data}
        rowKey={(row) => `${row.paymentSno}-${row.vendorAccountSno ?? "none"}-${row.companyAccountSno ?? "none"}`}
        isLoading={report.isLoading}
        error={report.error instanceof Error ? report.error.message : null}
        onRefresh={() => void report.refetch()}
        isRefreshing={report.isFetching}
        emptyMessage="No vendor transactions match the applied filters."
      />
    </>
  );
}
