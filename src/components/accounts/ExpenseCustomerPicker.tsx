"use client";

import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Box, Button, Dialog, HStack, Input, Portal, Stack, Table, Text } from "@chakra-ui/react";
import { LuPlus, LuSave } from "react-icons/lu";
import { DynamicForm } from "@/components/form";
import { customerInfoDefaults, customerInfoFields, customerInfoInput } from "./customerInfoFields";
import { customerInfoService, type CustomerInfoInput, type CustomerInfoRow } from "@/services/customerInfoService";
import { useAuth } from "@/hooks";

export function ExpenseCustomerPicker({ costId, busy, error, onClose, onConfirm }: {
  costId: string; busy: boolean; error?: string; onClose: () => void;
  onConfirm: (customer: CustomerInfoInput) => Promise<void>;
}) {
  const { user } = useAuth();
  const formId = useId();
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [picked, setPicked] = useState<CustomerInfoRow | null>(null);
  const searchRef = useRef<HTMLInputElement>(null), saveRef = useRef<HTMLButtonElement>(null);
  const customers = useQuery({ queryKey: ["customerInfo", user?.userId, "picker"], queryFn: () => customerInfoService.list(), enabled: !!user });
  const choices = (customers.data ?? []).filter((row) => row.billStatus !== "Y" && !row.cancelled
    && [row.customerName, row.mobileNo, row.phoneNo, row.emailId, row.acctCode, row.gstNumber, row.uniqueKey].some((value) => String(value ?? "").toLowerCase().includes(search.trim().toLowerCase())));
  // The first match is selected until the user picks another row.
  const selectedIndex = Math.max(0, choices.findIndex((row) => row.sno === picked?.sno));
  const selected = choices.at(selectedIndex) ?? null;
  const rowId = (sno: number) => `${formId}-customer-${sno}`;
  const move = (step: number) => {
    const next = choices[Math.min(choices.length - 1, Math.max(0, selectedIndex + step))];
    if (!next) return;
    setPicked(next);
    document.getElementById(rowId(next.sno))?.scrollIntoView({ block: "nearest" });
  };
  const confirm = async (customer: CustomerInfoInput) => {
    if (busy) return;
    try { await onConfirm({ ...customer, costId }); } catch { /* Keep the selection and show the save error. */ }
  };
  return <Dialog.Root open initialFocusEl={() => searchRef.current} placement="center" scrollBehavior="inside" closeOnInteractOutside={false} onOpenChange={({ open }) => { if (!open && !busy) onClose(); }}>
    <Portal><Dialog.Backdrop /><Dialog.Positioner p={3}><Dialog.Content maxW={creating ? "960px" : "800px"} maxH="90dvh"
      onKeyDown={(event) => {
        // Arrows change the customer wherever focus is in the list view, including on Save Batch.
        if (creating || busy || event.nativeEvent.isComposing || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
        event.preventDefault(); move(event.key === "ArrowDown" ? 1 : -1);
      }}>
      <Dialog.Header bg="tableHeaderBg" py={3}>
        <HStack justify="space-between" width="100%" gap={3} flexWrap="wrap">
          <Dialog.Title fontSize="md">{creating ? "Create Customer" : "For whom are these expenses?"}</Dialog.Title>
          {!creating && <Button size="sm" disabled={busy} onClick={() => setCreating(true)}><LuPlus />Create Customer</Button>}
        </HStack>
      </Dialog.Header>
      <Dialog.Body overflowY="auto">
        {creating ? <DynamicForm id={formId} columns={2} layout="horizontal" labelWidth="135px" hideActions
          fields={customerInfoFields.map((field) => field.name === "costId" ? { ...field, disabled: true } : field)}
          defaultValues={customerInfoDefaults(undefined, costId)} isSubmitting={busy}
          onSubmit={async (values) => confirm(customerInfoInput(values))} /> : <Stack gap={2}>
          <Input ref={searchRef} autoFocus size="sm" aria-label="Search customers" placeholder="Search name, mobile, account, GST or unique key..." value={search} disabled={busy} onChange={(event) => { setSearch(event.target.value); setPicked(null); }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") { event.preventDefault(); if (!event.repeat && selected) saveRef.current?.focus(); }
            }} />
          {customers.isLoading && <Text role="status">Loading customers...</Text>}
          {customers.error && <HStack><Text role="alert" color="fg.error">{customers.error.message}</Text><Button size="sm" variant="outline" onClick={() => void customers.refetch()}>Retry</Button></HStack>}
          <Box overflow="auto" maxH="45vh"><Table.Root size="sm" css={{
            borderCollapse: "separate", borderSpacing: 0,
            "& th, & td": { paddingBlock: "4px", fontSize: "13px" },
            "& th": { fontSize: "12px", fontWeight: "semibold" },
          }}><Table.Header position="sticky" top={0} zIndex={1}><Table.Row bg="tableHeaderBg">
            <Table.ColumnHeader>Customer</Table.ColumnHeader><Table.ColumnHeader>Mobile</Table.ColumnHeader><Table.ColumnHeader>City</Table.ColumnHeader><Table.ColumnHeader>Previous Key</Table.ColumnHeader>
          </Table.Row></Table.Header><Table.Body>
            {choices.map((row) => <Table.Row key={row.sno} id={rowId(row.sno)} aria-selected={selected?.sno === row.sno} scrollMarginTop="32px"
              cursor={busy ? undefined : "pointer"} bg={selected?.sno === row.sno ? "brand.subtle" : undefined} _hover={{ bg: selected?.sno === row.sno ? "brand.subtle" : "brandTint" }}
              onClick={() => { if (busy) return; setPicked(row); searchRef.current?.focus(); }}>
              <Table.Cell fontWeight="medium" color="brand.fg">{row.customerName}</Table.Cell>
              <Table.Cell>{row.mobileNo || row.phoneNo || "-"}</Table.Cell><Table.Cell>{row.city || "-"}</Table.Cell><Table.Cell>{row.uniqueKey}</Table.Cell>
            </Table.Row>)}
            {!customers.isLoading && !customers.error && !choices.length && <Table.Row><Table.Cell colSpan={4} py={5} textAlign="center">No customers found. Use Create Customer to add one.</Table.Cell></Table.Row>}
          </Table.Body></Table.Root></Box>
          <Text fontSize="sm" fontWeight="medium" aria-live="polite">{selected ? `Selected: ${selected.customerName} (${selected.uniqueKey})` : ""}</Text>
        </Stack>}
        <Text fontSize="xs" color="fg.muted" mt={1}>Customer details will be saved with this expense batch.</Text>
        {error && <Text role="alert" color="fg.error" mt={2}>{error}</Text>}
      </Dialog.Body>
      <Dialog.Footer>
        <Button variant="outline" disabled={busy} onClick={() => { if (creating) setCreating(false); else onClose(); }}>{creating ? "Back to customers" : "Close"}</Button>
        {creating ? <Button type="submit" form={formId} loading={busy}><LuSave />Create &amp; Save Batch</Button>
          : <Button ref={saveRef} disabled={!selected} loading={busy} onKeyDown={(event) => { if (event.key === "Enter" && event.repeat) event.preventDefault(); }} onClick={() => { if (selected) void confirm(customerInfoInput(customerInfoDefaults(selected))); }}><LuSave />Save Batch</Button>}
      </Dialog.Footer>
    </Dialog.Content></Dialog.Positioner></Portal>
  </Dialog.Root>;
}
