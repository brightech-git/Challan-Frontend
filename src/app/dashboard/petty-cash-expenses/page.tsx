"use client";
import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Box, Button, Dialog, Field, Grid, HStack, Input, Portal, Stack, Table, Text, Textarea } from "@chakra-ui/react";
import { LuBan, LuClipboardList, LuImage, LuPlus, LuRefreshCw, LuSave, LuTrash2, LuWallet } from "react-icons/lu";
import { TableExport } from "@/components/table/TableExport";
import { MasterDialog } from "@/components/master";
import { ExpenseCustomerPicker } from "@/components/accounts/ExpenseCustomerPicker";
import type { CustomerInfoInput } from "@/services/customerInfoService";
import type { FormValues } from "@/components/form";
import { useAuth, useMenuAccess } from "@/hooks";
import { financeMasterService } from "@/services/financeMasterService";
import { pettyCashService, type PettyCashBulk, type PettyCashRow } from "@/services/pettyCashService";
import { todayDateRange, localDateString } from "@/lib/date";
import { paymentRowSchema } from "@/lib/vendorPaymentValidation";
import { pettyCashCents as cents, pettyCashEntrySchema, pettyCashPaymentSchema, pettyCashReceiptSchema } from "@/lib/pettyCashValidation";
import { buildPettyCashLedger, pettyCashMoney as money, pettyCashTotals as totals } from "@/lib/pettyCashLedger";
import { toast, getErrorMessage } from "@/lib/toast";

type EditableCell = "billDate" | "receipt" | "payment" | "remarks";
type ExpenseUpdate = Parameters<typeof pettyCashService.update>[1];
function BillCopyUpload({ row, disabled, canUpload, onUpload }: { row: PettyCashRow; disabled: boolean; canUpload: boolean; onUpload: (file: File) => Promise<unknown> }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const url = row.billCopyUrl ? (/^https?:\/\//i.test(row.billCopyUrl) ? row.billCopyUrl : `${(process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? "").replace(/\/$/, "")}/${row.billCopyUrl.replace(/^\//, "")}`) : "";
  return <>
    <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,application/pdf" hidden onChange={async (event) => {
      const file = event.target.files?.[0]; event.target.value = "";
      if (!file || busy || disabled || !canUpload) return;
      if (!["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(file.type) || file.size > 5 * 1024 * 1024) {
        toast.error("Invalid bill copy", "Choose a PNG, JPG, WEBP image or PDF up to 5 MB."); return;
      }
      setBusy(true);
      try { await onUpload(file); } catch { /* The mutation displays the error. */ }
      finally { setBusy(false); }
    }} />
    <Button size="xs" variant="ghost" loading={busy} disabled={disabled} aria-label={`${url ? "View" : "Upload"} bill copy for bill ${row.billNo}`} title={url ? "View bill copy" : "Upload bill copy"} onClick={() => url ? setPreviewOpen(true) : input.current?.click()}><LuImage /></Button>
    <Dialog.Root open={previewOpen} size="xl" placement="center" onOpenChange={({ open }) => setPreviewOpen(open)}>
      <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content>
        <Dialog.Header><Dialog.Title>Bill {row.billNo} — attachment</Dialog.Title></Dialog.Header>
        <Dialog.Body><iframe src={url} title={`Bill copy ${row.billNo}`} style={{ width: "100%", height: "65vh", border: 0 }} /></Dialog.Body>
        <Dialog.Footer>
          <Button variant="outline" onClick={() => setPreviewOpen(false)}>Close</Button>
          {canUpload && <Button loading={busy} disabled={disabled} onClick={() => input.current?.click()}><LuImage />Replace attachment</Button>}
        </Dialog.Footer>
      </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>
  </>;
}
function ExpenseCell({ row, field, display, editable, busy, onSave }: {
  row: PettyCashRow; field: EditableCell; display: string; editable: boolean; busy: boolean;
  onSave: (row: PettyCashRow, input: ExpenseUpdate) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false), [value, setValue] = useState(""), [error, setError] = useState("");
  const active = useRef(false), saving = useRef(false);
  const numeric = field === "receipt" || field === "payment";
  const start = () => {
    if (!editable || busy || active.current) return;
    active.current = true;
    setValue(field === "billDate" ? row.billDate : field === "remarks" ? row.remarks ?? "" : String(field === "payment" ? row.paymentAmount : row.receiptAmount));
    setError(""); setEditing(true);
  };
  const commit = async (advance = false) => {
    if (!active.current || saving.current || busy) return;
    const parsed = (field === "payment" ? pettyCashPaymentSchema : field === "receipt" ? pettyCashReceiptSchema : field === "billDate" ? paymentRowSchema.shape.paymentDate : z.string().trim().max(500)).safeParse(value);
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    const input: ExpenseUpdate = { billDate: row.billDate, paymentAmount: String(row.paymentAmount), receiptAmount: String(row.receiptAmount), expenseTypeId: row.expenseTypeId, costId: row.costId, remarks: row.remarks };
    if (field === "billDate") input.billDate = parsed.data;
    else if (field === "remarks") input.remarks = parsed.data || null;
    else if (field === "receipt") input.receiptAmount = parsed.data;
    else input.paymentAmount = parsed.data;
    const valid = pettyCashEntrySchema.safeParse({ ...input, remarks: input.remarks ?? "" });
    if (!valid.success) { setError(valid.error.issues[0].message); return; }
    if (input.billDate === row.billDate && input.remarks === row.remarks && cents(input.paymentAmount) === cents(row.paymentAmount) && cents(input.receiptAmount) === cents(row.receiptAmount)) {
      active.current = false; setEditing(false);
      if (advance && numeric) requestAnimationFrame(() => document.getElementById(`expense-remarks-${row.sno}`)?.focus());
      return;
    }
    saving.current = true;
    try {
      await onSave(row, input); active.current = false; setEditing(false);
      if (advance && numeric) requestAnimationFrame(() => document.getElementById(`expense-remarks-${row.sno}`)?.focus());
    }
    catch (cause) { setError(getErrorMessage(cause)); }
    finally { saving.current = false; }
  };
  return <Table.Cell id={field === "remarks" ? `expense-remarks-${row.sno}` : undefined} tabIndex={field === "remarks" && editable ? 0 : undefined}
    textAlign={numeric ? "right" : undefined} whiteSpace={field === "remarks" ? "pre-wrap" : undefined} overflowWrap={field === "remarks" ? "anywhere" : undefined} onDoubleClick={start} cursor={editable ? "text" : undefined} title={editable ? "Double-click to edit. Enter or leave the cell to save; Escape to cancel." : undefined}>
    {editing ? <Stack gap={1} position="relative">{field === "remarks" ? <Textarea autoFocus size="sm" aria-label="Edit remarks" value={value} disabled={busy} aria-invalid={!!error} rows={3} resize="vertical" minW={0} width="100%" maxLength={500}
      onChange={(event) => { setValue(event.target.value); setError(""); }} onBlur={() => void commit()}
      onKeyDown={(event) => {
        if (event.key === "Escape") { event.preventDefault(); active.current = false; setEditing(false); }
        if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); if (!event.repeat) void commit(true); }
      }} /> : <Input autoFocus size="sm" aria-label={`Edit ${field}`} type={field === "billDate" ? "date" : "text"} inputMode={numeric ? "decimal" : undefined} value={value} disabled={busy} aria-invalid={!!error}
      position="relative" zIndex={1} bg="bg.panel" textAlign={numeric ? "right" : undefined} onFocus={(event) => { if (numeric) event.target.select(); }}
      onChange={(event) => { setValue(event.target.value); setError(""); }} onBlur={() => void commit()}
      onKeyDown={(event) => {
        if (event.key === "Escape") { event.preventDefault(); active.current = false; setEditing(false); }
        if (event.key === "Enter") { event.preventDefault(); if (!event.repeat) void commit(true); }
      }} />}{error && <Text width="0" minW="100%" whiteSpace="normal" fontSize="xs" color="fg.error" role="alert">{error}</Text>}</Stack> : display}
  </Table.Cell>;
}

export default function PettyCashExpensesPage() {
  const { user } = useAuth();
  return <PettyCashExpensesContent key={user?.selectedCostId ?? ""} />;
}

function PettyCashExpensesContent() {
  const { user } = useAuth();
  const allowed = useMenuAccess("PETTY_CASH_EXPENSES");
  const expenseAccess = useMenuAccess("EXPENSE_TYPES");
  const [createTypeOpen, setCreateTypeOpen] = useState(false);
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<PettyCashRow | null>(null);
  const [cancelRemarks, setCancelRemarks] = useState("");
  const cancelLock = useRef(false);
  const cache = useQueryClient();
  const [range, setRange] = useState(todayDateRange);
  const [billDate, setBillDate] = useState(localDateString);
  const costId = user?.selectedCostId ?? "";
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [receiptAmount, setReceiptAmount] = useState("");
  const [billCopy, setBillCopy] = useState<File>();
  const draftFileInput = useRef<HTMLInputElement>(null);
  const [remarks, setRemarks] = useState("");
  const [entryOpen, setEntryOpen] = useState(false);
  const [pending, setPending] = useState<{ id: number; paymentAmount: string; receiptAmount: string; billDate: string; remarks: string | null; billCopy?: File }[]>([]);
  const [entryError, setEntryError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null), nextId = useRef(0), saving = useRef(false);
  const dateRef = useRef<HTMLInputElement>(null);
  const receiptRef = useRef<HTMLInputElement>(null);
  const remarksRef = useRef<HTMLInputElement>(null);
  const types = useQuery({ queryKey: ["financeMaster", "expense", user?.userId], queryFn: () => financeMasterService.list("expense"), enabled: !!user });
  const createType = useMutation({
    mutationFn: (values: FormValues) => financeMasterService.save("expense", null, { expenseType: String(values.expenseType ?? "").trim().toUpperCase() }),
    onSuccess: async (created) => {
      await cache.invalidateQueries({ queryKey: ["financeMaster", "expense", user?.userId] });
      setSelectedId(created.expenseTypeId ?? null);
      setSearch("");
      setEntryOpen(false);
      setEntryError("");
      setCreateTypeOpen(false);
      toast.success("Expense type created");
    },
    onError: (error) => toast.error("Could not create expense type", getErrorMessage(error)),
  });
  const invalidDates = !!(range.fromDate && range.toDate && range.fromDate > range.toDate);
  const transactions = useQuery({ queryKey: ["pettyCash", costId, range], queryFn: () => pettyCashService.list(range.fromDate, range.toDate, costId), enabled: !!costId && !invalidDates });
  const selected = types.data?.find((row) => row.expenseTypeId === selectedId);
  const rows = useMemo(() => {
    return selectedId === null ? [] : (transactions.data ?? []).filter((row) => selectedId === 0 ? row.expenseTypeId === null : row.expenseTypeId === selectedId);
  }, [transactions.data, selectedId]);
  const unassigned = (transactions.data ?? []).filter((row) => row.expenseTypeId === null);
  const summary = totals(transactions.data ?? []);
  const summaryExportRows = [
    ...(types.data ?? []).map((type) => ({ expenseType: type.expenseType, ...totals((transactions.data ?? []).filter((row) => row.expenseTypeId === type.expenseTypeId)) }))
      .filter((row) => row.payment !== BigInt(0) || row.receipt !== BigInt(0)),
    ...(unassigned.length && (totals(unassigned).payment !== BigInt(0) || totals(unassigned).receipt !== BigInt(0)) ? [{ expenseType: "Unassigned receipts", ...totals(unassigned) }] : []),
    { expenseType: "Total", ...summary },
  ].map((row) => ({ expenseType: row.expenseType, payment: money(row.payment), receipt: money(row.receipt), balance: money(row.balance) }));
  const pendingSummary = totals(pending);
  const ledger = useMemo(() => buildPettyCashLedger(rows), [rows]);
  const selectedTotals = totals(rows);
  const save = useMutation({ mutationFn: (input: PettyCashBulk) => pettyCashService.createBulk(input),
    onSuccess: async (result) => { setPending([]); setEntryOpen(false); setCustomerPickerOpen(false); await Promise.all([cache.invalidateQueries({ queryKey: ["pettyCash"] }), cache.invalidateQueries({ queryKey: ["customerInfo"] })]); toast.success("Expenses saved", result.uniqueKey); },
    onError: (error) => toast.error("Could not save expenses", getErrorMessage(error)),
  });
  const update = useMutation({
    mutationFn: ({ row, input }: { row: PettyCashRow; input: ExpenseUpdate }) => pettyCashService.update(row, input),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: ["pettyCash"] }); toast.success("Transaction updated"); },
    onError: (error) => toast.error("Could not update transaction", getErrorMessage(error)),
  });
  const uploadBillCopy = useMutation({
    mutationFn: ({ row, file }: { row: PettyCashRow; file: File }) => pettyCashService.uploadBillCopy(row, file),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: ["pettyCash"] }); toast.success("Bill copy uploaded"); },
    onError: (error) => toast.error("Could not upload bill copy", getErrorMessage(error)),
  });
  const cancel = useMutation({
    mutationFn: ({ row, remarks }: { row: PettyCashRow; remarks: string }) => {
      if (user?.userId == null) throw new Error("Sign in before cancelling a transaction.");
      if (!row.uniqueKey?.trim()) throw new Error("This transaction has no unique key to cancel.");
      return pettyCashService.cancel(row.uniqueKey, remarks);
    },
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: ["pettyCash"] }); setCancelTarget(null); toast.success("All transactions for this bill cancelled"); },
    onError: (error) => toast.error("Could not cancel transaction", getErrorMessage(error)),
  });
  const add = (focusNext = true) => {
    if (!allowed.add || save.isPending || saving.current) return;
    if (!costId) { setEntryError("Select your cost center in the header before adding entries."); return; }
    if (!selected || !paymentRowSchema.shape.paymentDate.safeParse(billDate).success) { setEntryError("Select an expense type and a valid date first."); dateRef.current?.focus(); return; }
    const result = pettyCashEntrySchema.safeParse({ paymentAmount, receiptAmount, billDate, remarks });
    if (!result.success) {
      const issue = result.error.issues[0]; setEntryError(issue.message);
      (issue.path[0] === "receiptAmount" ? receiptRef : issue.path[0] === "remarks" ? remarksRef : inputRef).current?.focus(); return;
    }
    setPending((items) => [...items, { id: nextId.current++, ...result.data, remarks: result.data.remarks || null, billCopy }]); setPaymentAmount(""); setReceiptAmount(""); setRemarks(""); setBillCopy(undefined); setEntryError("");
    if (focusNext) dateRef.current?.focus();
    return true;
  };
  const discardEntry = () => {
    setPaymentAmount(""); setReceiptAmount(""); setRemarks(""); setBillCopy(undefined); setEntryError(""); setEntryOpen(false);
  };
  // Saves the open entry together with any rows already added.
  const saveEntry = () => {
    if (!allowed.add || saving.current || save.isPending || !selectedId) return;
    if (!costId) { setEntryError("Select your cost center in the header before saving."); return; }
    const blank = !paymentAmount.trim() && !receiptAmount.trim() && !remarks.trim() && !billCopy;
    if (!(blank && pending.length) && !add(false)) return;
    setEntryOpen(false); save.reset(); setCustomerPickerOpen(true);
  };
  const draftAmount = (value: string) => pettyCashReceiptSchema.safeParse(value).data ?? "0";
  const draftBalance = selectedTotals.balance + pendingSummary.balance + cents(draftAmount(paymentAmount)) - cents(draftAmount(receiptAmount));
  const confirmBatch = async (customer: CustomerInfoInput) => {
    if (!allowed.add || saving.current || !pending.length || !selectedId || !costId) return;
    saving.current = true;
    try { await save.mutateAsync({ uniqueKey: null, costId, customer: { ...customer, costId }, items: pending.map((row) => ({ paymentAmount: row.paymentAmount, receiptAmount: row.receiptAmount, expenseTypeId: selectedId, billDate: row.billDate, remarks: row.remarks, billCopy: row.billCopy })) }); }
    finally { saving.current = false; }
  };
  return <Stack gap={2}>
    <Grid templateColumns={{ base: "1fr", lg: "minmax(380px, 1.1fr) minmax(0, 2fr)" }} gap={3} alignItems="start">
      <Box minW={0} borderWidth="1px" borderRadius="lg" overflow="hidden" bg="bg.panel">
        <HStack px={3} py={2} mb={2} bg="brand.subtle" borderBottomWidth="1px" gap={2} justify="space-between" flexWrap="wrap">
          <HStack gap={2}><Box color="brand.fg"><LuClipboardList size={17} /></Box><Text fontWeight="semibold" whiteSpace="nowrap">Expenses</Text></HStack>
          <Input size="sm" flex="1" minW="90px" width="auto" placeholder="Search types" aria-label="Search expense types" value={search} onChange={(event) => setSearch(event.target.value)} />
          <HStack gap={2}>
            <TableExport iconOnly title="Expense Transactions" columns={[
              { key: "expenseType", header: "Expense Type" }, { key: "payment", header: "Payment" },
              { key: "receipt", header: "Receipt" }, { key: "balance", header: "Balance" },
            ]} rows={summaryExportRows} pageRows={summaryExportRows} disabled={transactions.isFetching || types.isLoading} />
            {expenseAccess.add && <Button size="sm" variant="outline" px={2} aria-label="Add expense type" title="Add expense type" disabled={!!pending.length || (!!paymentAmount.trim() || !!receiptAmount.trim()) || !!remarks.trim() || save.isPending} onClick={() => { createType.reset(); setCreateTypeOpen(true); }}><LuPlus /></Button>}
          </HStack>
        </HStack>
        {types.isLoading && <Text p={3} role="status">Loading expense types…</Text>}
        {types.error && <Text p={3} role="alert" color="fg.error">{types.error.message}</Text>}
        {!types.isLoading && !types.error && !types.data?.length && <Text p={3} fontSize="sm">Add an Expense Type in Masters first.</Text>}
        <Box maxH="65vh" overflow="auto"><Table.Root size="sm" tableLayout="auto" width="max-content" minW="100%" css={{ borderCollapse: "separate", borderSpacing: 0,
          "& th, & td": { paddingBlock: "3px", paddingInline: "8px", fontSize: "12px", whiteSpace: "nowrap" },
          "& th": { background: "brand.solid", color: "brand.contrast", fontSize: "12px", fontWeight: "semibold" },
          "& td button": { minHeight: "20px", height: "20px", padding: "0", fontSize: "12px", justifyContent: "flex-start", color: "black" },
        }}><Table.Header position="sticky" top={0} zIndex={2}><Table.Row bg="brand.solid"><Table.ColumnHeader>Expense Type</Table.ColumnHeader><Table.ColumnHeader textAlign="right">Payment</Table.ColumnHeader><Table.ColumnHeader textAlign="right">Receipt</Table.ColumnHeader><Table.ColumnHeader textAlign="right">Balance</Table.ColumnHeader></Table.Row></Table.Header>
          <Table.Body bg="white" color="black">
          {types.data?.filter((row) => String(row.expenseType).toLowerCase().includes(search.toLowerCase())).map((type) => <Table.Row key={type.expenseTypeId} bg={selectedId === type.expenseTypeId ? "brand.100" : "white"} _hover={{ bg: "brand.50" }}>
            <Table.Cell><Button variant="plain" size="xs" whiteSpace="nowrap" textAlign="left" color="black" fontWeight={selectedId === type.expenseTypeId ? "semibold" : "normal"} disabled={!!pending.length || save.isPending || (!!paymentAmount.trim() || !!receiptAmount.trim()) || !!remarks.trim()} onClick={() => { setSelectedId(type.expenseTypeId!); setEntryOpen(false); setEntryError(""); }}>{type.expenseType}</Button></Table.Cell>
            {(["payment", "receipt", "balance"] as const).map((key) => <Table.Cell key={key} textAlign="right" whiteSpace="nowrap">{money(totals((transactions.data ?? []).filter((row) => row.expenseTypeId === type.expenseTypeId))[key])}</Table.Cell>)}
          </Table.Row>)}
          {!!unassigned.length && <Table.Row bg={selectedId === 0 ? "brand.100" : "white"}>
            <Table.Cell><Button variant="plain" size="sm" disabled={!!pending.length || (!!paymentAmount.trim() || !!receiptAmount.trim()) || !!remarks.trim() || save.isPending} onClick={() => { setSelectedId(0); setEntryOpen(false); setEntryError(""); }}>Unassigned receipts</Button></Table.Cell>
            {(["payment", "receipt", "balance"] as const).map((key) => <Table.Cell key={key} textAlign="right" whiteSpace="nowrap">{money(totals(unassigned)[key])}</Table.Cell>)}
          </Table.Row>}
          </Table.Body>
          <Table.Footer bg="brand.50" color="black"><Table.Row fontWeight="bold"><Table.Cell>Total</Table.Cell>{(["payment", "receipt", "balance"] as const).map((key) => <Table.Cell key={key} textAlign="right" whiteSpace="nowrap">{money(summary[key])}</Table.Cell>)}</Table.Row></Table.Footer>
        </Table.Root></Box>
      </Box>
      <Box minW={0} borderWidth="1px" borderRadius="lg" overflow="hidden" bg="bg.panel">
        <HStack px={3} py={2} bg="brand.subtle" borderBottomWidth="1px" justify="space-between" gap={2} overflowX="auto">
          <HStack gap={2} minW={0} flex="1"><Box color="brand.fg" flexShrink={0}><LuWallet size={17} /></Box><Text fontWeight="semibold" truncate>{selected ? selected.expenseType : selectedId === 0 ? "Unassigned receipts" : "Cash Expenses"}</Text></HStack>
          <HStack gap={2} flexShrink={0}>
          {([['fromDate', 'From'], ['toDate', 'To']] as const).map(([key, label]) => <Field.Root key={key} width="150px" flexDirection="row" alignItems="center" gap={2} invalid={invalidDates}><Field.Label fontSize="xs" mb={0} flexShrink={0}>{label}</Field.Label><Input type="date" size="sm" fontSize="xs" minW={0} flex="1" value={range[key]} onChange={(event) => setRange((current) => ({ ...current, [key]: event.target.value }))} /></Field.Root>)}
          <Button size="sm" variant="outline" aria-label="Refresh transactions" title="Refresh transactions" loading={transactions.isFetching} disabled={invalidDates} onClick={() => void transactions.refetch()}><LuRefreshCw /></Button>
        </HStack>
          <HStack flexShrink={0}>
            <TableExport title={`${selected?.expenseType ?? (selectedId === 0 ? "Unassigned receipts" : "All expense types")} - Cash Expenses`} columns={[
              { key: "billNo", header: "Bill No" }, { key: "index", header: "S.No" },
              { key: "payment", header: "Payments" }, { key: "receipt", header: "Receipts" },
              { key: "balance", header: "Balance" }, { key: "remarks", header: "Remarks", exportValue: (row) => row.billStatus === "Y" ? "Cancelled" : row.remarks || "-" },
              { key: "uniqueKey", header: "Unique Key" }, { key: "rowSign", header: "Row Sign" }, { key: "billDate", header: "Date" },
              { key: "expenseType", header: "Expense Type", exportValue: (row) => row.expenseType ?? types.data?.find((type) => type.expenseTypeId === row.expenseTypeId)?.expenseType ?? "Unassigned" },
              { key: "customerName", header: "Customer", exportValue: (row) => row.customer?.customerName ?? "" },
            ]} rows={ledger} pageRows={ledger} footer={(records) => {
              const total = totals(records);
              return { billNo: "Total", payment: money(total.payment), receipt: money(total.receipt), balance: money(total.balance) };
            }} disabled={selectedId === null || transactions.isFetching} />
            {allowed.add && <Button size="sm" disabled={!selected || save.isPending} onClick={() => { if (entryOpen) { add(); return; } setEntryOpen(true); setEntryError(""); }}><LuPlus />Add New</Button>}
            {/* Keeps focus in the entry row on press so the click saves it in one step. */}
            {allowed.add && (entryOpen || !!pending.length) && <Button size="sm" colorPalette="green" title="Save all unsaved entries" loading={save.isPending} onMouseDown={(event) => event.preventDefault()} onClick={saveEntry}><LuSave />Save</Button>}
          </HStack>
        </HStack>
        {invalidDates && <Text px={3} py={2} role="alert" color="fg.error" fontSize="xs">From date must be on or before To date.</Text>}
        {transactions.isLoading && <Text p={3} role="status">Loading entries...</Text>}
        {transactions.error && <Text p={3} role="alert" color="fg.error">{transactions.error.message}</Text>}
        <Box overflow="auto" maxH="65vh"><Table.Root size="sm" variant="outline" tableLayout="auto" width="100%"
          css={{
            // Separate borders stay attached to the sticky header while rows scroll.
            borderCollapse: "separate", borderSpacing: 0,
            "& th, & td": { borderInlineEndWidth: "1px", borderBottomWidth: "1px", borderColor: "border", whiteSpace: "nowrap", paddingBlock: "4px", fontSize: "12px" },
            "& th": { background: "brand.solid", color: "brand.contrast", fontSize: "12px", fontWeight: "semibold", paddingBlock: "6px" },
            // Every column shrinks to its content; Remarks takes whatever is left and wraps.
            "& th:not(:nth-child(7))": { width: "1px" },
            "& td:nth-child(7)": { whiteSpace: "pre-wrap", overflowWrap: "anywhere" },
            "& th:last-child, & td:last-child": { borderInlineEndWidth: "0" },
            // Create and edit boxes: square-cornered, solid outline.
            "& td input, & td textarea": { borderRadius: "4px", borderWidth: "1px", borderColor: "brand.fg", background: "bg.panel", boxShadow: "none", fontSize: "12px", paddingInline: "6px" },
            "& td input": { height: "28px", minHeight: "28px", width: "auto", minWidth: "100%", fieldSizing: "content" },
            "& td:nth-child(7) input": { width: "100%", minWidth: "0" },
            "& td input:focus, & td textarea:focus": { borderColor: "brand.fg", outline: "1px solid", outlineColor: "brand.fg", outlineOffset: "0" },
            "& td input[aria-invalid=true], & td textarea[aria-invalid=true]": { borderColor: "border.error", outlineColor: "border.error" },
            "& td button, & td a": { width: "24px", minWidth: "24px", height: "24px", paddingInline: "0", flexShrink: 0 },
          }}>
          <Table.Header position="sticky" top={0} zIndex={2}><Table.Row bg="brand.solid">
            <Table.ColumnHeader>S.No</Table.ColumnHeader><Table.ColumnHeader>Bill No</Table.ColumnHeader><Table.ColumnHeader>Date</Table.ColumnHeader>
            <Table.ColumnHeader textAlign="right">Payments</Table.ColumnHeader><Table.ColumnHeader textAlign="right">Receipts</Table.ColumnHeader>
            <Table.ColumnHeader textAlign="right">Balance</Table.ColumnHeader><Table.ColumnHeader>Remarks</Table.ColumnHeader>
          </Table.Row></Table.Header>
          <Table.Body>
            {ledger.map((row) => <Table.Row key={row.sno} bg={row.billStatus === "Y" ? "red.subtle" : undefined}>
              <Table.Cell><HStack gap={1} whiteSpace="nowrap" flexWrap="nowrap"><Text minW="24px" flex="1" title={`Bill ${row.billNo} | ${row.rowSign}`}>{row.index}</Text>
                {(row.billCopyUrl || (row.billStatus !== "Y" && allowed.edit)) && <BillCopyUpload canUpload={row.billStatus !== "Y" && allowed.edit} row={row} disabled={update.isPending || uploadBillCopy.isPending} onUpload={(file) => uploadBillCopy.mutateAsync({ row, file })} />}
                {row.billStatus !== "Y" && allowed.edit && <Button size="xs" variant="ghost" colorPalette="red" aria-label={`Cancel bill ${row.billNo}`} title="Cancel all transactions for this bill" disabled={cancel.isPending || !row.uniqueKey?.trim()} onClick={() => { cancel.reset(); setCancelRemarks(""); setCancelTarget(row); }}><LuBan /></Button>}
                {row.billStatus === "Y" && <Box color="fg.error" title={`Cancelled${row.cancelRemarks ? `: ${row.cancelRemarks}` : ""}`} aria-label="Cancelled transaction"><LuBan /></Box>}
              </HStack></Table.Cell>
              <Table.Cell whiteSpace="nowrap">{row.billNo}</Table.Cell>
              {(["billDate", "payment", "receipt"] as const).map((field) => <ExpenseCell key={field} row={row} field={field} display={field === "billDate" ? row.billDate : row[field]} editable={allowed.edit && row.billStatus !== "Y"} busy={update.isPending || uploadBillCopy.isPending} onSave={(row, input) => update.mutateAsync({ row, input })} />)}
              <Table.Cell textAlign="right">{row.balance}</Table.Cell>
              <ExpenseCell row={row} field="remarks" display={row.billStatus === "Y" ? "Cancelled" : row.remarks || "-"} editable={allowed.edit && row.billStatus !== "Y"} busy={update.isPending || uploadBillCopy.isPending} onSave={(row, input) => update.mutateAsync({ row, input })} />
            </Table.Row>
            )}
            {pending.map((row, index) => <Table.Row key={`pending-${row.id}`} bg="brand.subtle">
              <Table.Cell><HStack gap={1}><Text minW="24px" flex="1">{ledger.length + index + 1}</Text>{row.billCopy && <Box display="flex" justifyContent="center" color="brand.fg" role="img" aria-label={`Attached: ${row.billCopy.name}`} title={row.billCopy.name}><LuImage /></Box>}<Button size="xs" variant="ghost" colorPalette="red" aria-label={`Remove unsaved entry ${index + 1}`} disabled={save.isPending} onClick={() => setPending((items) => items.filter((item) => item.id !== row.id))}><LuTrash2 /></Button></HStack></Table.Cell><Table.Cell>-</Table.Cell><Table.Cell whiteSpace="nowrap">{row.billDate}</Table.Cell>
              <Table.Cell textAlign="right">{money(cents(row.paymentAmount))}</Table.Cell>
              <Table.Cell textAlign="right">{money(cents(row.receiptAmount))}</Table.Cell>
              <Table.Cell textAlign="right">{money(selectedTotals.balance + totals(pending.slice(0, index + 1)).balance)}</Table.Cell>
              <Table.Cell>{row.remarks || "-"}</Table.Cell>
            </Table.Row>)}
            {allowed.add && entryOpen && <Table.Row bg="brand.subtle" onBlur={(event) => {
              if (event.currentTarget.contains(event.relatedTarget as Node | null) || save.isPending) return;
              // The file chooser or another window took focus; the entry is still being edited.
              if (event.currentTarget.contains(document.activeElement)) return;
              if ((paymentAmount.trim() || receiptAmount.trim() || remarks.trim()) && !add(false)) return;
              discardEntry();
            }} onKeyDown={(event) => {
              if (event.key === "Escape") { event.preventDefault(); discardEntry(); }
            }}>
              <Table.Cell><HStack gap={1} justify="flex-end">
                <input ref={draftFileInput} type="file" accept="image/png,image/jpeg,image/webp,application/pdf" hidden onChange={(event) => {
                  const file = event.target.files?.[0]; event.target.value = "";
                  if (!file) return;
                  if (!["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(file.type) || file.size > 5 * 1024 * 1024) {
                    toast.error("Invalid bill copy", "Choose a PNG, JPG, WEBP image or PDF up to 5 MB."); return;
                  }
                  setBillCopy(file);
                }} />
                <Button size="xs" variant="ghost" color={billCopy ? "brand.fg" : "fg.muted"} aria-label={billCopy ? `Replace attached bill copy ${billCopy.name}` : "Attach bill copy"} title={billCopy?.name ?? "Attach bill copy"} onClick={() => draftFileInput.current?.click()}><LuImage /></Button>
                <Button size="xs" variant="ghost" colorPalette="red" aria-label="Discard new entry" title="Discard new entry" onClick={discardEntry}><LuTrash2 /></Button></HStack></Table.Cell>
              <Table.Cell>-</Table.Cell>
              <Table.Cell><Input autoFocus ref={dateRef} type="date" size="xs" h="26px" px={1.5} bg="bg.panel" aria-label="Entry date" value={billDate} disabled={save.isPending} onChange={(event) => setBillDate(event.target.value)} onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault(); if (event.repeat) return;
                if (!paymentRowSchema.shape.paymentDate.safeParse(billDate).success) { setEntryError("Enter a valid date."); return; }
                setEntryError(""); inputRef.current?.focus();
              }} /></Table.Cell>
              <Table.Cell><Input ref={inputRef} onFocus={(event) => event.target.select()} size="xs" h="26px" px={1.5} bg="bg.panel" textAlign="right" inputMode="decimal" aria-label="Payment amount (INR)" aria-required placeholder="0.00" value={paymentAmount} disabled={save.isPending} onChange={(event) => { setPaymentAmount(event.target.value); setEntryError(""); }} onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault(); if (event.repeat) return;
                const result = pettyCashPaymentSchema.safeParse(paymentAmount);
                if (!result.success) { setEntryError(result.error.issues[0].message); return; }
                setEntryError(""); receiptRef.current?.focus();
              }} /></Table.Cell>
              <Table.Cell><Input ref={receiptRef} onFocus={(event) => event.target.select()} size="xs" h="26px" px={1.5} bg="bg.panel" textAlign="right" inputMode="decimal" aria-label="Receipt amount (INR)" placeholder="0.00" value={receiptAmount} disabled={save.isPending} onChange={(event) => { setReceiptAmount(event.target.value); setEntryError(""); }} onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault(); if (event.repeat) return;
                const result = pettyCashEntrySchema.safeParse({ paymentAmount, receiptAmount, billDate, remarks });
                if (!result.success) { setEntryError(result.error.issues[0].message); return; }
                setEntryError(""); remarksRef.current?.focus();
              }} /></Table.Cell>
              <Table.Cell textAlign="right">{money(draftBalance)}</Table.Cell>
              <Table.Cell><Input ref={remarksRef} size="xs" h="26px" px={1.5} bg="bg.panel" aria-label="Remarks" placeholder="-" title="Press Enter to add this entry and start another" maxLength={500} value={remarks} disabled={save.isPending}
                onChange={(event) => { setRemarks(event.target.value); setEntryError(""); }}
                onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); if (!event.repeat) add(); } }} /></Table.Cell>
            </Table.Row>}
            {Array.from({ length: Math.max(0, 8 - ledger.length - pending.length - (entryOpen ? 1 : 0)) }, (_, index) => <Table.Row key={`blank-${index}`} aria-hidden="true" height="32px">
              {Array.from({ length: 7 }, (_, column) => <Table.Cell key={column}>&nbsp;</Table.Cell>)}
            </Table.Row>)}
          </Table.Body>
          <Table.Footer><Table.Row fontWeight="bold"><Table.Cell colSpan={3}>Total</Table.Cell><Table.Cell textAlign="right">{money(selectedTotals.payment + pendingSummary.payment)}</Table.Cell><Table.Cell textAlign="right">{money(selectedTotals.receipt + pendingSummary.receipt)}</Table.Cell><Table.Cell textAlign="right">{money(selectedTotals.balance + pendingSummary.balance)}</Table.Cell><Table.Cell>{pending.length ? `${pending.length} unsaved` : ""}</Table.Cell></Table.Row></Table.Footer>
        </Table.Root></Box>
        {entryError && <Text p={3} role="alert" fontSize="xs" color="fg.error">{entryError}</Text>}
      </Box>
    </Grid>
    {customerPickerOpen && <ExpenseCustomerPicker costId={costId} busy={save.isPending} error={save.error?.message} onClose={() => setCustomerPickerOpen(false)} onConfirm={confirmBatch} />}
    <Dialog.Root open={!!cancelTarget} size="sm" placement="center" closeOnInteractOutside={false} onOpenChange={({ open }) => { if (!open && !cancel.isPending) setCancelTarget(null); }}>
      <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content>
        <Dialog.Header><Dialog.Title>Cancel bill {cancelTarget?.billNo}?</Dialog.Title></Dialog.Header>
        <Dialog.Body>
          <Text fontSize="sm" mb={3}>This cancels every transaction belonging to this bill.</Text>
          <Field.Root required><Field.Label>Cancellation remarks<Field.RequiredIndicator /></Field.Label>
            <Textarea autoFocus maxLength={500} value={cancelRemarks} disabled={cancel.isPending} onChange={(event) => setCancelRemarks(event.target.value)} />
          </Field.Root>
          {cancel.error && <Text role="alert" color="fg.error" mt={2}>{cancel.error.message}</Text>}
        </Dialog.Body>
        <Dialog.Footer><Button variant="outline" disabled={cancel.isPending} onClick={() => setCancelTarget(null)}>Close</Button>
          <Button colorPalette="red" disabled={!cancelRemarks.trim()} loading={cancel.isPending} onClick={async () => {
            if (!cancelTarget || !allowed.edit || !cancelRemarks.trim() || cancelLock.current) return;
            cancelLock.current = true;
            try { await cancel.mutateAsync({ row: cancelTarget, remarks: cancelRemarks }); } catch { /* Keep remarks for retry. */ }
            finally { cancelLock.current = false; }
          }}>Confirm cancellation</Button></Dialog.Footer>
      </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>
    {createTypeOpen && <MasterDialog recordLabel="Expense Type" fields={[
      { name: "expenseType", label: "Expense Type", type: "text", required: true, uppercase: true, maxLength: 100, schema: z.string().trim().min(1, "Expense type is required").max(100) },
    ]} defaultValues={{ expenseType: "" }} onClose={() => setCreateTypeOpen(false)} isSubmitting={createType.isPending} formError={createType.error?.message}
      onSubmit={async (values) => { if (!expenseAccess.add) return; await createType.mutateAsync(values); }} />}
  </Stack>;
}
