"use client";

import { useRef, useState, type FormEvent } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Box, Button, Field, Grid, HStack, Input, Select, Stack, Text, createListCollection } from "@chakra-ui/react";
import { AccountDetailsMaster } from "@/components/accounts/AccountDetailsMaster";
import { useMenuAccess } from "@/hooks";
import { LuPlus, LuTrash2 } from "react-icons/lu";
import { MasterDialogFrame } from "@/components/master";
import type { SelectOption } from "@/components/form";
import { useCreateBulkVendorPayments } from "@/hooks";
import type { VendorPaymentBulkInput } from "@/types";
// import { PAYMENT_MODES, PAYMENT_STATUSES } from "@/types"; // Used by the commented inputs below.
import { localDateString } from "@/lib/date";
import { bulkPaymentEntrySchema, paymentRowSchema } from "@/lib/vendorPaymentValidation";
import { printTransferLetter } from "./PrintTransferButton";
import { getErrorMessage, toast } from "@/lib/toast";

type Draft = z.input<typeof bulkPaymentEntrySchema>;
const newPayment = (): Draft["payments"][number] => ({
  amount: "", paymentDate: localDateString(), paymentMode: "Cheque", paymentStatus: "Pending",
  transactionRefNo: "", chequeNo: "", invoiceNo: "", remarks: "",
});

export function BulkPaymentDialog({ companies, vendors, loading, loadError, onClose, onNew, onRefresh, canPrint }: {
  companies: SelectOption[]; vendors: SelectOption[]; loading: boolean; loadError?: string;
  onClose: () => void; onNew: () => void; onRefresh: () => void;
  canPrint: boolean;
}) {
  const save = useCreateBulkVendorPayments();
  const companyAccess = useMenuAccess("COMPANY_ACCOUNTS"), vendorAccess = useMenuAccess("VENDOR_ACCOUNTS");
  const [createKind, setCreateKind] = useState<"company" | "vendor" | null>(null);
  const [openParty, setOpenParty] = useState<string | null>(null);
  const locked = useRef(false);
  const adding = useRef(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState("");
  const [batchLocked, setBatchLocked] = useState(false);
  const { register, control, trigger, setValue, handleSubmit, formState: { errors } } = useForm<Draft, unknown, VendorPaymentBulkInput>({
    resolver: zodResolver(bulkPaymentEntrySchema),
    defaultValues: { companyId: "", vendorId: "", chequeNo: "", payments: [] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "payments" });
  const addAmount = async () => {
    if (adding.current || locked.current || save.isPending || loading || loadError) return;
    adding.current = true;
    try {
      if (!await trigger(["companyId", "vendorId", "chequeNo"], { shouldFocus: true })) return;
      const result = paymentRowSchema.shape.amount.safeParse(amount);
      if (!result.success) {
        setAmountError(result.error.issues[0].message); amountRef.current?.focus(); return;
      }
      append({ ...newPayment(), amount: result.data }, { shouldFocus: false });
      setBatchLocked(true); setAmount(""); setAmountError("");
      amountRef.current?.focus();
    } finally { adding.current = false; }
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked.current || save.isPending || loading || loadError) return;
    if (amount.trim()) {
      setAmountError("Press Enter or Add to include this amount before saving.");
      amountRef.current?.focus(); return;
    }
    locked.current = true;
    try {
      await handleSubmit(async (input) => {
        let created;
        try { created = await save.mutateAsync(input); } catch { return; }
        onClose();
        if (canPrint) {
          try {
            const uniqueKey = created[0]?.uniqueKey?.trim();
            if (!uniqueKey || created.some((row) => row.uniqueKey?.trim() !== uniqueKey)) throw new Error("The save response did not contain one shared unique key. Print from the payment list.");
            await printTransferLetter(uniqueKey);
          } catch (error) { toast.error("Payments saved, but printing failed", getErrorMessage(error)); }
        }
      })(event);
    } finally { locked.current = false; }
  };

  return <MasterDialogFrame recordLabel="Vendor Payments" columns={2} isSubmitting={save.isPending}
    saveDisabled={loading || !!loadError || !companies.length || !vendors.length || !fields.length} onClose={onClose} onNew={onNew} onOpenRecords={onRefresh}>
    {(formId) => <form id={formId} onSubmit={submit} noValidate
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
        const target = event.target as HTMLElement;
        if (!["INPUT", "SELECT"].includes(target.tagName) || target === amountRef.current) return;
        event.preventDefault();
        if (event.repeat) return;
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
          'input:not([type="hidden"]), select'
        )).filter((control) => !control.matches(":disabled") && control.tabIndex !== -1);
        const index = controls.indexOf(target as HTMLInputElement | HTMLSelectElement);
        if (index >= 0) controls[index + 1]?.focus();
      }}>
      <Stack gap={2} asChild><fieldset disabled={save.isPending} style={{ border: 0, minWidth: 0 }}>
        {loading && <Text role="status">Loading accounts…</Text>}
        {loadError && <Text role="alert" color="fg.error">{loadError}</Text>}
        <Box asChild><fieldset disabled={batchLocked} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr 1fr" }} gap={2}>
          {([['companyId', 'Company', companies], ['vendorId', 'Vendor', vendors]] as const).map(([name, label, options]) => (
            <Field.Root key={name} required invalid={!!errors[name]}>
              <Field.Label fontSize="xs">{label}<Field.RequiredIndicator /></Field.Label>
              <Controller control={control} name={name} render={({ field }) => <Select.Root size="sm"
                collection={createListCollection({ items: options })} value={field.value ? [field.value] : []}
                open={openParty === name} onOpenChange={({ open }) => setOpenParty(open ? name : null)}
                disabled={batchLocked || loading || !!loadError} positioning={{ strategy: "fixed", sameWidth: true }}
                onValueChange={({ value }) => {
                  field.onChange(value[0] ?? "");
                  requestAnimationFrame(() => {
                    const form = amountRef.current?.closest("form");
                    form?.querySelector<HTMLElement>(name === "companyId" ? '[aria-label="Select vendor"]' : '[name="chequeNo"]')?.focus();
                  });
                }}>
                <Select.HiddenSelect name={field.name} />
                <Select.Control><Select.Trigger aria-label={`Select ${label.toLowerCase()}`} ref={field.ref} onBlur={field.onBlur}><Select.ValueText placeholder={`Select ${label.toLowerCase()}`} /></Select.Trigger><Select.IndicatorGroup><Select.Indicator /></Select.IndicatorGroup></Select.Control>
                <Select.Positioner zIndex="popover"><Select.Content maxH="260px" overflowY="auto" p={1}>
                  {options.map((item) => <Select.Item key={item.value} item={item} fontSize="xs" py={1.5}><Select.ItemText>{item.label}</Select.ItemText><Select.ItemIndicator /></Select.Item>)}
                  {(name === "companyId" ? companyAccess.add : vendorAccess.add) && <Button type="button" size="xs" variant="ghost" width="full" justifyContent="start"
                    onPointerDown={(event) => {
                      event.preventDefault(); event.stopPropagation();
                      setOpenParty(null); setCreateKind(name === "companyId" ? "company" : "vendor");
                    }}
                    onClick={() => { setOpenParty(null); setCreateKind(name === "companyId" ? "company" : "vendor"); }}><LuPlus />Create {label}</Button>}
                </Select.Content></Select.Positioner>
              </Select.Root>} />
              <Field.ErrorText>{errors[name]?.message}</Field.ErrorText>
              {!loading && !options.length && <Field.HelperText>Add an active {label.toLowerCase()} account first.</Field.HelperText>}
            </Field.Root>
          ))}
        <Field.Root invalid={!!errors.chequeNo}>
          <Field.Label fontSize="xs">Cheque number</Field.Label>
          <Input size="sm" {...register("chequeNo")} maxLength={20} />
          <Field.ErrorText>{errors.chequeNo?.message}</Field.ErrorText>
        </Field.Root>
        </Grid>
        </fieldset></Box>
        {batchLocked && <Text fontSize="xs" color="fg.muted">Company, vendor and cheque are locked for this batch. Use New for another batch.</Text>}
        <HStack align="flex-end" gap={2}>
          <Field.Root required invalid={!!amountError} flex={1}>
            <Field.Label fontSize="xs">Amount (INR)<Field.RequiredIndicator /></Field.Label>
            <Input ref={amountRef} size="sm" inputMode="decimal" aria-label="Amount to add" autoComplete="off"
              value={amount} onChange={(event) => { setAmount(event.target.value); setAmountError(""); }}
              onKeyDown={(event) => {
                if (event.key === "Enter") { event.preventDefault(); event.stopPropagation(); if (!event.repeat && !event.nativeEvent.isComposing) void addAmount(); }
              }} />
            <Field.ErrorText>{amountError}</Field.ErrorText>
          </Field.Root>
          <Button type="button" size="sm" variant="outline" onClick={() => void addAmount()}><LuPlus />Add</Button>
        </HStack>
        {fields.length > 0 && <Box borderWidth="1px" borderRadius="md" maxH="200px" overflowY="auto">
        {fields.map((row, index) => <HStack key={row.id} px={2} py={1} borderBottomWidth={index < fields.length - 1 ? "1px" : "0"} gap={2}>
          <Text fontSize="xs" color="fg.muted" width="24px">{index + 1}</Text>
          <Text fontSize="sm" flex={1}>{row.amount}</Text>
            <Button type="button" size="xs" variant="ghost" colorPalette="red"
              aria-label={`Remove payment ${index + 1}`} onClick={() => remove(index)}><LuTrash2 />Remove</Button>
        </HStack>)}
        </Box>}
            {/* Other inputs retained for later use. Hidden fields keep today's date,
                Cheque payment mode, Pending status, and blank optional values.
            {([['amount', 'Amount (INR)', 'text'], ['paymentDate', 'Payment date', 'date'], ['paymentMode', 'Payment mode', 'select'], ['paymentStatus', 'Status', 'select'], ['transactionRefNo', 'Transaction reference', 'text'], ['chequeNo', 'Cheque number', 'text'], ['invoiceNo', 'Invoice number', 'text'], ['remarks', 'Remarks', 'text']] as const).map(([name, label, type]) => {
              const error = errors.payments?.[index]?.[name];
              return <Field.Root key={name} invalid={!!error} required={['amount', 'paymentDate', 'paymentMode', 'paymentStatus'].includes(name)}>
                <Field.Label fontSize="xs">{label}<Field.RequiredIndicator /></Field.Label>
                {type === "select" ? <NativeSelect.Root size="sm"><NativeSelect.Field aria-label={`Payment ${index + 1} ${label}`} {...register(`payments.${index}.${name}`)}>
                  <option value="">Select {label.toLowerCase()}</option>
                  {(name === "paymentMode" ? PAYMENT_MODES : PAYMENT_STATUSES).map((value) => <option key={value} value={value}>{value}</option>)}
                </NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root>
                  : <Input size="sm" type={type} inputMode={name === "amount" ? "decimal" : undefined}
                    aria-label={`Payment ${index + 1} ${label}`} {...register(`payments.${index}.${name}`)} />}
                <Field.ErrorText>{error?.message}</Field.ErrorText>
              </Field.Root>;
            })}
            */}
        <Text fontSize="xs" color="fg.muted">{fields.length} amount(s) added. Enter adds the next amount; Save creates the batch.</Text>
        {errors.payments?.root?.message && <Text role="alert" color="fg.error">{errors.payments.root.message}</Text>}
        {save.error && <Text role="alert" color="fg.error">{save.error.message}</Text>}
      </fieldset></Stack>
      {createKind && <AccountDetailsMaster kind={createKind} quickCreate onClose={() => setCreateKind(null)}
        onCreated={(account) => { setValue(createKind === "company" ? "companyId" : "vendorId", account.partyId, { shouldValidate: true }); setCreateKind(null); }} />}
    </form>}
  </MasterDialogFrame>;
}
