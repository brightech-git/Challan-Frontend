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
import { partyIdSchema } from "@/lib/accountValidation";
import { printTransferLetter } from "./PrintTransferButton";
import { getErrorMessage, toast } from "@/lib/toast";

type Draft = z.input<typeof bulkPaymentEntrySchema>;
const newPayment = (): Draft["payments"][number] => ({
  vendorId: "",
  amount: "", paymentDate: localDateString(), paymentMode: "Cheque", paymentStatus: "Pending",
  transactionRefNo: "", invoiceNo: "", remarks: "",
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
  const chequeRef = useRef<HTMLInputElement>(null);
  const vendorRef = useRef<HTMLButtonElement>(null);
  const nextPartyFocus = useRef<"companyId" | "vendorId" | null>(null);
  const pendingCreate = useRef<"companyId" | "vendorId" | null>(null);
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState("");
  const [batchLocked, setBatchLocked] = useState(false);
  const { register, control, trigger, setValue, getValues, setError, clearErrors, handleSubmit, formState: { errors } } = useForm<Draft, unknown, VendorPaymentBulkInput>({
    resolver: zodResolver(bulkPaymentEntrySchema),
    defaultValues: { companyId: "", vendorId: "", chequeNo: "", payments: [] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "payments" });
  const chequeField = register("chequeNo");
  const focusAfterParty = (name: "companyId" | "vendorId") => {
    if (name === "companyId") chequeRef.current?.focus();
    else amountRef.current?.focus();
  };
  const openAccountCreate = (name: "companyId" | "vendorId") => {
    if (save.isPending || (name === "companyId" ? !companyAccess.add || batchLocked : !vendorAccess.add)) return;
    nextPartyFocus.current = null;
    if (openParty === name) {
      pendingCreate.current = name;
      setOpenParty(null);
    } else if (!pendingCreate.current) {
      setCreateKind(name === "companyId" ? "company" : "vendor");
    }
  };
  const addAmount = async () => {
    if (adding.current || locked.current || save.isPending || loading || loadError) return;
    adding.current = true;
    try {
      if (!await trigger(["companyId", "chequeNo"], { shouldFocus: true })) return;
      const vendor = partyIdSchema("Vendor ID").safeParse(getValues("vendorId"));
      if (!vendor.success) { setError("vendorId", { message: "Select a vendor for this payment." }); vendorRef.current?.focus(); return; }
      const result = paymentRowSchema.shape.amount.safeParse(amount);
      if (!result.success) {
        setAmountError(result.error.issues[0].message); amountRef.current?.focus(); return;
      }
      append({ ...newPayment(), vendorId: vendor.data, amount: result.data }, { shouldFocus: false });
      setValue("vendorId", ""); clearErrors("vendorId");
      setBatchLocked(true); setAmount(""); setAmountError("");
      requestAnimationFrame(() => vendorRef.current?.focus());
    } finally { adding.current = false; }
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked.current || save.isPending || loading || loadError) return;
    if (amount.trim() || getValues("vendorId")) {
      setAmountError("Add the current vendor and amount before saving.");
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

  const partyField = (name: "companyId" | "vendorId", label: string, options: SelectOption[]) => {
    const canCreate = name === "companyId" ? companyAccess.add : vendorAccess.add;
    const createItem = { value: `__create_${name}`, label: `Create ${label}` };
    return (
            <Field.Root key={name} required invalid={!!errors[name]}>
              <Field.Label fontSize="xs">{label}<Field.RequiredIndicator /></Field.Label>
              <Controller control={control} name={name} render={({ field }) => <Select.Root size="sm"
                collection={createListCollection({ items: canCreate ? [...options, createItem] : options })} value={field.value ? [field.value] : []}
                open={openParty === name} onOpenChange={({ open }) => setOpenParty(open ? name : null)}
                onExitComplete={() => {
                  if (pendingCreate.current === name) {
                    pendingCreate.current = null;
                    setCreateKind(name === "companyId" ? "company" : "vendor");
                    return;
                  }
                  if (nextPartyFocus.current === name) { nextPartyFocus.current = null; focusAfterParty(name); }
                }}
                disabled={(name === "companyId" && batchLocked) || loading || !!loadError} positioning={{ strategy: "fixed", sameWidth: true }}
                onValueChange={({ value }) => {
                  if (value[0] === createItem.value) {
                    openAccountCreate(name);
                    return;
                  }
                  field.onChange(value[0] ?? ""); clearErrors(name);
                  nextPartyFocus.current = name;
                  setOpenParty(null);
                  requestAnimationFrame(() => focusAfterParty(name));
                }}>
                <Select.HiddenSelect name={field.name} />
                <Select.Control><Select.Trigger aria-label={`Select ${label.toLowerCase()}`} ref={(node) => { field.ref(node); if (name === "vendorId") vendorRef.current = node; }} onBlur={field.onBlur}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || event.nativeEvent.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || openParty === name || !field.value) return;
                    event.preventDefault(); event.stopPropagation();
                    if (!event.repeat) focusAfterParty(name);
                  }}><Select.ValueText placeholder={`Select ${label.toLowerCase()}`} /></Select.Trigger><Select.IndicatorGroup><Select.Indicator /></Select.IndicatorGroup></Select.Control>
                <Select.Positioner zIndex="popover"><Select.Content maxH="260px" overflowY="auto" p={1}>
                  {options.map((item) => <Select.Item key={item.value} item={item} fontSize="xs" py={1.5} borderRadius="sm"
                    _highlighted={{ bg: "brand.solid", color: "brand.contrast" }}>
                    <Select.ItemText>{item.label}</Select.ItemText><Select.ItemIndicator /></Select.Item>)}
                  {canCreate && <Select.Item item={createItem} fontSize="xs" py={2} mt={1} borderTopWidth="1px" borderRadius="sm" color="brand.fg"
                    onPointerDown={(event) => {
                      event.preventDefault(); event.stopPropagation();
                      openAccountCreate(name);
                    }}
                    onClick={(event) => { event.preventDefault(); event.stopPropagation(); openAccountCreate(name); }}
                    _highlighted={{ bg: "brand.solid", color: "brand.contrast" }}>
                    <LuPlus /><Select.ItemText>{createItem.label}</Select.ItemText>
                  </Select.Item>}
                </Select.Content></Select.Positioner>
              </Select.Root>} />
              <Field.ErrorText>{errors[name]?.message}</Field.ErrorText>
              {!loading && !options.length && <Field.HelperText>Add an active {label.toLowerCase()} account first.</Field.HelperText>}
            </Field.Root>
    );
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
        <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap={2}>
          {partyField("companyId", "Company", companies)}
        <Field.Root required invalid={!!errors.chequeNo}>
          <Field.Label fontSize="xs">Cheque number<Field.RequiredIndicator /></Field.Label>
          <Input size="sm" {...chequeField} ref={(node) => { chequeField.ref(node); chequeRef.current = node; }} maxLength={20} onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) { event.preventDefault(); event.stopPropagation(); if (!event.repeat) vendorRef.current?.focus(); }
          }} />
          <Field.ErrorText>{errors.chequeNo?.message}</Field.ErrorText>
        </Field.Root>
        </Grid>
        </fieldset></Box>
        {batchLocked && <Text fontSize="xs" color="fg.muted">Company and cheque are shared by all payments. Select a vendor and amount for each row.</Text>}
        <HStack align="flex-end" gap={2} flexWrap={{ base: "wrap", sm: "nowrap" }}>
          <Box flex={1} minW="160px">{partyField("vendorId", "Vendor", vendors)}</Box>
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
          <Text fontSize="xs" flex={1}>{vendors.find((vendor) => vendor.value === row.vendorId)?.label ?? row.vendorId}</Text><Text fontSize="sm" textAlign="right">{row.amount}</Text>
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
        <Text fontSize="xs" color="fg.muted">{fields.length} payment(s) added. Enter adds the vendor and amount; Save creates the batch.</Text>
        {errors.payments?.root?.message && <Text role="alert" color="fg.error">{errors.payments.root.message}</Text>}
        {save.error && <Text role="alert" color="fg.error">{save.error.message}</Text>}
      </fieldset></Stack>
      {createKind && <AccountDetailsMaster kind={createKind} quickCreate onClose={() => setCreateKind(null)}
        onCreated={(account) => { setValue(createKind === "company" ? "companyId" : "vendorId", account.partyId, { shouldValidate: true }); setCreateKind(null);
          requestAnimationFrame(() => { if (createKind === "company") amountRef.current?.closest("form")?.querySelector<HTMLElement>('[name="chequeNo"]')?.focus(); else amountRef.current?.focus(); });
        }} />}
    </form>}
  </MasterDialogFrame>;
}
