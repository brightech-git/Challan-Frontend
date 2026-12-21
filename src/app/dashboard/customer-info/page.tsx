"use client";

import { useState } from "react";
import NextLink from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, HStack, Input, Stack, Text } from "@chakra-ui/react";
import { LuPlus } from "react-icons/lu";
import { DataTable, type ColumnConfig } from "@/components/table";
import { MasterDialog, StatusBadge } from "@/components/master";
import { customerInfoDefaults, customerInfoFields, customerInfoInput, customerTextFields } from "@/components/accounts/customerInfoFields";
import { customerInfoService, type CustomerInfoInput, type CustomerInfoRow } from "@/services/customerInfoService";
import { useAuth, useMenuAccess } from "@/hooks";
import { getErrorMessage, toast } from "@/lib/toast";

const columns: ColumnConfig<CustomerInfoRow>[] = [
  { key: "sno", header: "ID" }, { key: "uniqueKey", header: "Unique Key" },
  ...customerTextFields.map(([key, header]) => ({ key, header })),
  { key: "dtOfBirth", header: "Date of Birth" }, { key: "dtOfWedding", header: "Wedding Date" }, { key: "cashId", header: "Cash ID" },
  { key: "billStatus", header: "Status", exportValue: (row) => row.billStatus === "Y" ? "Cancelled" : "Active", render: (row) => <StatusBadge active={row.billStatus !== "Y"} /> },
  { key: "createdBy", header: "Created By" }, { key: "createdDate", header: "Created Date" },
  { key: "cancelOper", header: "Cancelled By" }, { key: "cancelDate", header: "Cancel Date" }, { key: "cancelTime", header: "Cancel Time" },
];

export default function CustomerInfoPage() {
  const allowed = useMenuAccess("CUSTOMER_INFO");
  const pettyAccess = useMenuAccess("PETTY_CASH_EXPENSES");
  const { user } = useAuth();
  const cache = useQueryClient();
  const [search, setSearch] = useState("");
  const [uniqueKey, setUniqueKey] = useState("");
  const [editing, setEditing] = useState<CustomerInfoRow | null>(null);
  const query = useQuery({ queryKey: ["customerInfo", user?.userId, uniqueKey], queryFn: () => customerInfoService.list(undefined, uniqueKey), enabled: !!user });
  const save = useMutation({
    mutationFn: ({ sno, input }: { sno: number; input: CustomerInfoInput }) => customerInfoService.update(sno, input),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: ["customerInfo"] }); setEditing(null); toast.success("Customer details updated"); },
    onError: (error) => toast.error("Could not update customer", getErrorMessage(error)),
  });
  return <Stack gap={3}>
    <HStack justify="space-between" flexWrap="wrap">
      <Text fontSize="sm" color="fg.muted">New customers are saved with a Petty Cash batch. Existing customer details can be edited here.</Text>
      {pettyAccess.add && <Button size="sm" asChild><NextLink href="/dashboard/petty-cash-expenses"><LuPlus />Create with expenses</NextLink></Button>}
    </HStack>
    <Input width="280px" size="sm" placeholder="Filter by unique key" aria-label="Filter by unique key" value={uniqueKey} maxLength={25} onChange={(event) => setUniqueKey(event.target.value.toUpperCase())} />
    <DataTable title="Customer Info" columns={columns}
      data={query.data?.filter((row) => customerTextFields.some(([key]) => String(row[key] ?? "").toLowerCase().includes(search.toLowerCase())) || row.uniqueKey.toLowerCase().includes(search.toLowerCase()))}
      rowKey={(row) => row.sno} isLoading={query.isLoading} error={query.error?.message} searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search name, mobile, account, GST..."
      onRefresh={() => void query.refetch()} isRefreshing={query.isFetching} rowBackground={(row) => row.billStatus === "Y" ? "red.subtle" : undefined}
      onEdit={allowed.edit ? (row) => { if (row.billStatus === "Y") { toast.error("Cannot edit", "This customer is cancelled."); return; } save.reset(); setEditing(row); } : undefined} />
    {editing && <MasterDialog key={editing.sno} recordLabel="Customer" editingName={editing.customerName} columns={2} maxWidth="960px" labelWidth="135px"
      fields={customerInfoFields} defaultValues={customerInfoDefaults(editing)} onClose={() => setEditing(null)} isSubmitting={save.isPending} formError={save.error?.message}
      onSubmit={async (values) => { if (allowed.edit && editing.billStatus !== "Y") await save.mutateAsync({ sno: editing.sno, input: customerInfoInput(values) }); }} />}
  </Stack>;
}
