"use client";

import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { vendorPaymentService } from "@/services/accountService";
import { Badge, Box, Button, Dialog, Grid, Input, NativeSelect, Portal, Text, useDisclosure } from "@chakra-ui/react";
import { AddNewButton } from "@/components/master";
import { DataTable } from "@/components/table";
import { ColumnConfig } from "@/components/table/types";
import { DynamicForm, FieldConfig, FormValues } from "@/components/form";
import {
  useChallanFormats,
  useCreateChallanFormat,
  useDeleteChallanFormat,
  useUpdateChallanFormat,
  useTranWts,
  useTranWt,
  useStateMasters,
  useMenuAccess,
} from "@/hooks";
import { ChallanFormat, ChallanFormatInput } from "@/types";
import { injectAuthorizationTemplate, injectTemplateData } from "../generate-receipt/challanTemplate";
import { amountInWords } from "@/lib/numberToWords";
import Link from "next/link";
import { useCopyLabels } from "@/hooks/useCopyLabels";
import { formatCompanyAddress, receiptTransaction } from "@/lib/companyAddress";
import { jobWorkData } from "@/lib/jobWorkData";

/**
 * Challan Format CRUD page — follows the same DataTable + DynamicForm-in-Dialog
 * shape as Company/Metal Master. `content` is raw HTML with `{{fieldName}}`
 * (including nested paths like `{{fromCompanyDetails.companyName}}`)
 * placeholders that get filled in from a TranWt record when a transaction
 * is printed — see the Print action on the Transactions page.
 */

const FORMAT_INFO = {
  TRANSFERFORM: { label: "Bank Transfer Letter", variable: "data", rootId: "transfer-letter-printable" },
  DELIVERYFORM: { label: "Delivery Challan", variable: "tranWt", rootId: "receipt-printable" },
  AUTHFORM: { label: "Authorization Letter", variable: "data", rootId: "auth-letter-printable" },
  COMPANYFORM: { label: "Company Form", variable: "tranWt", rootId: "company-form-printable" },
  JOBWORKFORM: { label: "Job Work Issue", variable: "tranWt", rootId: "job-work-printable" },
} as const;
const normalizeFormatId = (id: string) => id.trim().toUpperCase();

function formatFields(editing: boolean): FieldConfig[] {
  return [
    {
      name: "id",
      label: "Format ID",
      type: "text",
      required: true,
      colSpan: 1,
      placeholder: "DELIVERYFORM / AUTHFORM / COMPANYFORM / JOBWORKFORM",
      disabled: editing,
      helperText: editing ? "Format ID can't be changed after creation" : "Use DELIVERYFORM, AUTHFORM, COMPANYFORM or JOBWORKFORM for receipt generation. IDs are saved in uppercase.",
    },
    {
      name: "content",
      label: "HTML Content",
      type: "textarea",
      colSpan: 1,
      placeholder: "<table>...{{fromCompanyDetails.companyName}}...</table>",
      helperText: "DELIVERYFORM, COMPANYFORM and JOBWORKFORM use tranWt; AUTHFORM uses data (including data.partyName). Keep the printable root ID shown in the preview checks.",
    },
  ];
}

export default function ChallanFormatPage() {
  const previewFrame = useRef<HTMLIFrameElement>(null);
  const [editing, setEditing] = useState<ChallanFormat | null>(null);
  const [previewContent, setPreviewContent] = useState("");
  const [previewFormatId, setPreviewFormatId] = useState("");
  const [partyPreview, setPartyPreview] = useState<{ id: string; value: string } | null>(null);
  const [editorSession, setEditorSession] = useState(0);
  const [previewTransactionId, setPreviewTransactionId] = useState("");
  const { labels: copyLabels } = useCopyLabels();
  const [copyLabelId, setCopyLabelId] = useState("");
  const selectedCopyLabel = copyLabels.find((label) => label.id === copyLabelId) ?? copyLabels[0];
  const headerRight = selectedCopyLabel?.name ?? "";
  const dialog = useDisclosure();
  const allowed = useMenuAccess("CHALLAN_FORMATS");
  const { data: transactions, isLoading: transactionsLoading, error: transactionsError } = useTranWts();
  const { data: states } = useStateMasters();
  const { data: transaction, isLoading: transactionLoading, error: transactionError } = useTranWt(
    previewTransactionId ? Number(previewTransactionId) : null
  );
  const normalizedId = normalizeFormatId(previewFormatId);
  const [paymentKey, setPaymentKey] = useState("SFL270002");
  const transfer = useQuery({ queryKey: ["vendorPayments", "letter", paymentKey.trim()],
    queryFn: () => vendorPaymentService.getAll({ uniqueKey: paymentKey.trim() }),
    enabled: normalizedId === "TRANSFERFORM" && !!paymentKey.trim(),
  });
  const formatInfo = FORMAT_INFO[normalizedId as keyof typeof FORMAT_INFO];
  const isAuthorization = formatInfo ? formatInfo.variable === "data" : !/\b(?:const|let|var)\s+tranWt\s*=/.test(previewContent);
  const previewPartyName = partyPreview?.id === previewTransactionId ? partyPreview.value : transaction?.partyName ?? "";
  const hasPrintableRoot = !formatInfo || new RegExp(`\\bid\\s*=\\s*["']${formatInfo.rootId}["']`).test(previewContent);

  const previewHtml = useMemo(() => {
    if (normalizedId === "TRANSFERFORM") return injectTemplateData(previewContent, { payments: transfer.data ?? [] }, { varName: "data" });
    if (!transaction || !previewTransactionId) return previewContent;
    const from = {
      ...transaction.fromCompanyDetails,
      cinNo: transaction.fromCompanyDetails?.cinNo ?? null,
    };
    const to = transaction.toCompanyDetails;
    const authorization = {
      partyName: previewPartyName.trim(),
      headerRight,
      fromCompanyDetails: from,
      toCompanyDetails: to,
      date: transaction.tranDate,
      jurisdiction: "Chennai",
      carrierName: to?.companyName ?? transaction.toCompanyId,
      carrierAddress: formatCompanyAddress(to),
      sentDate: transaction.tranDate,
      destination: formatCompanyAddress(to),
      goldWeight: transaction.netWt,
      ornamentsWeight: transaction.netWt,
      cashAmount: transaction.total,
      amountInWordsText: amountInWords(transaction.total ?? 0),
      invoiceNo: String(transaction.id),
      invoiceDate: transaction.tranDate,
      company: {
        area: from?.area,
        city: from?.city,
        companyName: from?.companyName,
        subtitle: transaction.header1,
        email: from?.email,
        website: null, cin: from.cinNo, cinNo: from.cinNo,
        gstNo: from?.gstNo, panNo: from?.panNo,
        branchAddress: formatCompanyAddress(from),
        branchPhone: from?.phone,
        regdAddress: formatCompanyAddress(from), centreNo: null,
      },
    };
    const delivery = { ...(normalizedId === "JOBWORKFORM" ? jobWorkData(transaction, states, headerRight)
      : normalizedId === "COMPANYFORM" ? transaction : receiptTransaction(transaction)), headerRight, fontSize: "large" };
    const html = isAuthorization ? injectAuthorizationTemplate(previewContent, authorization)
      : injectTemplateData(previewContent, delivery, {
        varName: "tranWt", logoClass: normalizedId === "COMPANYFORM" ? undefined : "logo-symbol",
      });
    const values: Record<string, unknown> = { ...authorization, ...delivery, tranWt: delivery, data: authorization };
    return html.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (placeholder, path: string) => {
      const value = path.split(".").reduce<unknown>((current, key) =>
        current != null && typeof current === "object" ? (current as Record<string, unknown>)[key] : undefined, values);
      if (value == null) return placeholder;
      return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
    });
  }, [previewContent, transaction, previewTransactionId, headerRight, isAuthorization, normalizedId, previewPartyName, states, transfer.data]);

  const { data, isLoading, error, refetch, isFetching } = useChallanFormats();
  const createFormat = useCreateChallanFormat();
  const updateFormat = useUpdateChallanFormat();
  const deleteFormat = useDeleteChallanFormat();

  const columns: ColumnConfig<ChallanFormat>[] = useMemo(
    () => [
      { key: "id", header: "ID" },
      {
        key: "content",
        header: "Content",
        render: (row) => (
          <Text color="fg.muted" lineClamp={1}>
            {row.content || "—"}
          </Text>
        ),
      },
      {
        key: "length",
        header: "Size",
        render: (row) => (
          <Badge colorPalette="gray">{(row.content?.length ?? 0).toLocaleString()} chars</Badge>
        ),
      },
    ],
    []
  );

  const openCreate = () => {
    setEditing(null);
    setPreviewContent("");
    setPreviewFormatId("");
    setPartyPreview(null);
    setEditorSession((session) => session + 1);
    dialog.setOpen(true);
  };

  const openEdit = (row: ChallanFormat) => {
    setEditing(row);
    setPreviewContent(row.content ?? "");
    setPreviewFormatId(row.id);
    setPartyPreview(null);
    setEditorSession((session) => session + 1);
    dialog.setOpen(true);
  };

  const handleSubmit = async (values: FormValues) => {
    const input: ChallanFormatInput = {
      id: editing?.id ?? normalizeFormatId(String(values.id ?? "")),
      content: (values.content as string) || null,
    };

    if (editing) {
      await updateFormat.mutateAsync({ id: editing.id, input });
    } else {
      await createFormat.mutateAsync(input);
    }
    dialog.setOpen(false);
  };

  const handleDelete = async (row: ChallanFormat) => {
    if (!confirm(`Delete challan format "${row.id}"?`)) return;
    await deleteFormat.mutateAsync(row.id);
  };

  return (
    <>
      {allowed.add && <AddNewButton onClick={openCreate} />}
      <DataTable<ChallanFormat>
        title="Challan Format List"
        onRefresh={() => void refetch()}
        isRefreshing={isFetching}
        columns={columns}
        data={data}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        error={error instanceof Error ? error.message : null}
        onEdit={allowed.edit ? openEdit : undefined}
        onDelete={handleDelete}
      />

      <Dialog.Root
        open={dialog.open}
        onOpenChange={(details) => dialog.setOpen(details.open)}
        size="full"
        scrollBehavior="inside"
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content>
              <Dialog.Header>
                <Dialog.Title>{editing ? "Edit Challan Format" : "New Challan Format"}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body pb={6}>
                <Box mb={5}>
                  {normalizedId === "TRANSFERFORM" && <Box mb={3}>
                    <Text asChild fontWeight="medium"><label htmlFor="transfer-key">Payment unique key</label></Text>
                    <Input id="transfer-key" value={paymentKey} onChange={(event) => setPaymentKey(event.target.value)} placeholder="e.g. SFL270002" />
                    <Text fontSize="sm">Paste the HTML from /templates/transfer-letter.html with Format ID TRANSFERFORM.</Text>
                    {transfer.isFetching && <Text role="status">Loading payments…</Text>}
                    {transfer.error && <Text role="alert" color="fg.error">{transfer.error.message}</Text>}
                  </Box>}
                  <Text asChild fontWeight="medium" mb={2}><label htmlFor="format-preview-transaction">Preview data</label></Text>
                  <NativeSelect.Root>
                    <NativeSelect.Field id="format-preview-transaction" value={previewTransactionId}
                      onChange={(event) => setPreviewTransactionId(event.target.value)}>
                      <option value="">{transactionsLoading ? "Loading transactions..." : "No transaction — show template only"}</option>
                      {(transactions ?? []).map((record) => (
                        <option key={record.id} value={String(record.id)}>
                          #{record.id} — {record.fromCompanyName ?? record.fromCompanyDetails?.companyName ?? record.fromCompanyId} → {record.toCompanyName ?? record.toCompanyDetails?.companyName ?? record.toCompanyId} ({record.tranDate?.slice(0, 10) ?? "no date"})
                        </option>
                      ))}
                    </NativeSelect.Field>
                    <NativeSelect.Indicator />
                  </NativeSelect.Root>
                  <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4} mt={4}>
                    <Box>
                      <Text asChild mb={2} fontWeight="medium"><label htmlFor="preview-copy-type">Header right</label></Text>
                      <NativeSelect.Root>
                        <NativeSelect.Field id="preview-copy-type" value={selectedCopyLabel?.id ?? ""} onChange={(event) => setCopyLabelId(event.target.value)}>
                          {!copyLabels.length && <option value="">No copy labels available</option>}
                          {copyLabels.map((label) => <option key={label.id} value={label.id}>{label.name}</option>)}
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                      <Text mt={2} fontSize="sm"><Link href="/dashboard/copy-labels" target="_blank" rel="noopener noreferrer">Manage copy labels ↗</Link></Text>
                    </Box>
                    {isAuthorization && (
                      <Box>
                        <Text asChild mb={2} fontWeight="medium"><label htmlFor="format-preview-party-name">Party Name (preview only)</label></Text>
                        <Input id="format-preview-party-name" value={previewPartyName} disabled={!transaction || !previewTransactionId}
                          placeholder="Enter authorised person's name"
                          onChange={(event) => setPartyPreview({ id: previewTransactionId, value: event.target.value })} />
                        <Text mt={2} fontSize="xs" color="fg.muted">Checks the opening name field. This does not update the transaction.</Text>
                      </Box>
                    )}
                  </Grid>
                  {formatInfo && <Box mt={3}>
                    <Badge colorPalette="blue">{normalizedId} · {formatInfo.label}</Badge>
                    <Text fontSize="xs" color="fg.muted" mt={2}>Data variable: {formatInfo.variable} · Printable root: #{formatInfo.rootId}</Text>
                    {!!previewContent.trim() && <Text fontSize="xs" mt={1} color={hasPrintableRoot ? "green.600" : "orange.600"} role="status">
                      {hasPrintableRoot ? "Printable root found." : `Add id="${formatInfo.rootId}" to the document container so Print/PDF can find it.`}
                    </Text>}
                  </Box>}
                  {transactionLoading && <Text mt={2} role="status">Loading preview data...</Text>}
                  {(transactionsError || transactionError) && <Text mt={2} color="fg.error" role="alert">Could not load preview data. Please try again.</Text>}
                </Box>
                <Grid templateColumns={{ base: "1fr", xl: "minmax(320px, 1fr) minmax(0, 2fr)" }} gap={6}>
                <Box
                  minW={0}
                  css={{ "& textarea": { minHeight: "480px", fontFamily: "monospace", resize: "vertical" } }}
                  onChangeCapture={(event) => {
                    const target = event.target;
                    if (target instanceof HTMLTextAreaElement && target.name === "content") {
                      setPreviewContent(target.value);
                    }
                    if (target instanceof HTMLInputElement && target.name === "id") {
                      setPreviewFormatId(target.value);
                    }
                  }}
                >
                <DynamicForm
                  key={editorSession}
                  fields={formatFields(!!editing)}
                  columns={1}
                  defaultValues={editing}
                  onSubmit={handleSubmit}
                  onCancel={() => dialog.setOpen(false)}
                  isSubmitting={createFormat.isPending || updateFormat.isPending}
                  formError={
                    (createFormat.error as Error | undefined)?.message ??
                    (updateFormat.error as Error | undefined)?.message ??
                    null
                  }
                  submitLabel={editing ? "Save changes" : "Create format"}
                />
                </Box>
                <Box minW={0}>
                  <Text fontWeight="semibold" mb={2}>Live preview</Text>
                  {allowed.print && <Button size="sm" variant="outline" mb={3}
                    disabled={!previewContent.trim() || (normalizedId === "TRANSFERFORM" && (transfer.isFetching || !transfer.data?.length))}
                    onClick={() => previewFrame.current?.contentWindow?.postMessage("challan-print-preview", "*")}>
                    Print / Save as PDF
                  </Button>}
                  <Text color="fg.muted" fontSize="sm" mb={3}>
                    Updates as you edit using the selected transaction. Saving keeps your original HTML template.
                  </Text>
                  <Box borderWidth="1px" borderRadius="md" overflow="auto" bg="gray.100">
                    {previewContent.trim() ? (
                      <iframe
                        title="Challan format live preview"
                        ref={previewFrame}
                        sandbox="allow-scripts allow-modals"
                        srcDoc={previewHtml + `<script>window.addEventListener('message',async function(event){if(event.source!==window.parent||event.data!=='challan-print-preview')return;await document.fonts.ready;await Promise.all(Array.from(document.images).map(function(img){return img.decode().catch(function(){});}));window.focus();window.print();});</script>`}
                        style={{ display: "block", width: "100%", minWidth: "820px", height: "1160px", border: 0, background: "white" }}
                      />
                    ) : (
                      <Text p={8} color="gray.600">Enter HTML content to preview your challan format.</Text>
                    )}
                  </Box>
                </Box>
                </Grid>
              </Dialog.Body>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </>
  );
}
