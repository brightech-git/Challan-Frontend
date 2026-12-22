"use client";

import { useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Box, Button, Checkbox, Dialog, Field, Grid, HStack, Input, NativeSelect, Portal, Stack, Text } from "@chakra-ui/react";
import { LuDownload, LuPrinter, LuSlidersHorizontal, LuFileText, LuFileSpreadsheet } from "react-icons/lu";
import { useAccess, useAuth } from "@/hooks";
import { getCurrentPage } from "@/components/layout/nav-items";
import type { ColumnConfig } from "./types";
import { exportDocument } from "@/common/export/lib/exportService";
import { htmlDocument } from "@/common/export/lib/exportSerializers";
import { DEFAULT_EXPORT_APPEARANCE, readExportPreferences, writeExportPreferences } from "@/common/export/lib/exportPreferences";
import { EXPORT_FORMATS, type ExportAppearance, type ExportData, type ExportFormat, type ExportValue } from "@/common/export/types/exportTypes";
import { parseExportRowNumbers } from "@/common/export/lib/exportRowStyles";
import { filterExportRecords, hasCancellationFields, isCancelledRecord, type CancelledRecords } from "@/common/export/lib/exportRecords";

function textValue(value: ReactNode): string {
  if (value == null || typeof value === "boolean") return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(textValue).join(" ");
  if (typeof value === "object" && "props" in value) return textValue((value.props as { children?: ReactNode }).children);
  return "";
}

export function TableExport<T>({ title, columns, rows, pageRows, disabled, iconOnly = false, footer }: {
  title: string; columns: ColumnConfig<T>[]; rows: T[]; pageRows: T[]; disabled?: boolean; iconOnly?: boolean;
  footer?: (records: T[]) => Record<string, ExportValue>;
}) {
  const path = usePathname();
  const menu = getCurrentPage(path)?.menuId;
  const { can } = useAccess();
  const { user } = useAuth();
  const canExport = !!menu && can(menu, "excel"), canPrint = !!menu && can(menu, "print");
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [chosen, setChosen] = useState(columns.map((col) => col.key));
  const [scope, setScope] = useState("results");
  const [cancelledRecords, setCancelledRecords] = useState<CancelledRecords>("include");
  const [selected, setSelected] = useState<number[]>([]);
  const [reportTitle, setReportTitle] = useState(title);
  const [fileName, setFileName] = useState(title);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("landscape");
  const [appearance, setAppearance] = useState<ExportAppearance>({ ...DEFAULT_EXPORT_APPEARANCE, companyHeader: false, showTotals: false });
  const [format, setFormat] = useState<ExportFormat>("xlsx");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [styleRows, setStyleRows] = useState("");
  const [styleColumn, setStyleColumn] = useState("");
  const [bold, setBold] = useState(true);
  const [color, setColor] = useState("#172033");
  const [background, setBackground] = useState("#fff2cc");
  const key = `challan.export:${user?.userId}:${path}:${title}`;
  const available = EXPORT_FORMATS.filter((item) => item.id === "print" || item.id === "pdf" ? canPrint : canExport);
  const activeColumns = columns.filter((col) => chosen.includes(col.key));
  const canFilterCancellation = hasCancellationFields(rows);
  const cancellationPolicy = canFilterCancellation ? cancelledRecords : "include";
  const resultRows = filterExportRecords(rows, cancellationPolicy);
  const currentPageRows = filterExportRecords(pageRows, cancellationPolicy);
  const selectedRows = filterExportRecords(rows.filter((_, index) => selected.includes(index)), cancellationPolicy);
  const exportRows = scope === "page" ? currentPageRows : scope === "selected" ? selectedRows : resultRows;
  const makeData = (records: T[]): ExportData => ({
    title: reportTitle, appearance,
    rowStyles: { ...(() => { try { return Object.fromEntries(parseExportRowNumbers(styleRows, exportRows.length).filter((index) => index < records.length).map((index) => [index, { bold, color, background }])); } catch { return {}; } })(), ...(footer ? { [records.length]: { bold: true } } : {}) },
    columnStyles: styleColumn ? { [styleColumn]: { bold, color, background } } : {},
    branding: { companyName: "", phone: "", email: "", generatedBy: user?.name ?? "", generatedAt: new Date().toISOString() },
    columns: activeColumns.map((col) => ({ key: col.key, label: col.header })),
    rows: [...records.map((row) => activeColumns.map((col): ExportValue => {
      if (col.exportValue) return col.exportValue(row);
      const raw = (row as Record<string, unknown>)[col.key];
      if (raw != null && ["string", "number", "boolean"].includes(typeof raw)) return raw as ExportValue;
      return col.render ? textValue(col.render(row)) : null;
    })), ...(footer ? [activeColumns.map((col) => footer(records)[col.key] ?? null)] : [])],
  });
  const preview = htmlDocument(makeData(exportRows.slice(0, 100)), orientation);
  const show = () => {
    const saved = readExportPreferences(window.localStorage, key);
    setChosen(saved.columns?.filter((id) => columns.some((col) => col.key === id)) ?? columns.map((col) => col.key));
    setOrientation(saved.orientation ?? "landscape"); setAppearance(saved.appearance ?? { ...DEFAULT_EXPORT_APPEARANCE, companyHeader: false, showTotals: false });
    setReportTitle(saved.titleOverride ?? title); setFileName(saved.fileName ?? title); setRemember(saved.remember ?? true);
    setFormat(available.find((item) => item.id === saved.format)?.id ?? available[0].id);
    setCancelledRecords(saved.cancelledRecords ?? "include");
    setSelected([]); setStyleRows(""); setStyleColumn(""); setScope(saved.scope === "page" ? "page" : "results"); setError(""); setMore(false); setOpen(true);
  };
  const run = async (kind: ExportFormat = format) => {
    if (busyRef.current || !available.some((item) => item.id === kind)) return;
    setFormat(kind);
    busyRef.current = true; setBusy(true); setError("");
    try {
      if (!reportTitle.trim() || !fileName.trim()) throw new Error("Enter a report title and file name.");
      if (styleRows.trim()) parseExportRowNumbers(styleRows, exportRows.length);
      try { writeExportPreferences(window.localStorage, key, { remember, columns: chosen, appearance, orientation, scope: scope as "page" | "selected" | "results", fileName, titleOverride: reportTitle, format: kind, cancelledRecords }); } catch { /* Export still works without browser storage. */ }
      await exportDocument(makeData(exportRows), kind, { fileName, orientation });
      if (kind === "copy") setError("Copied to clipboard.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Export failed."); }
    finally { busyRef.current = false; setBusy(false); }
  };
  if (!available.length) return null;
  return <>
    <Button size="sm" variant="outline" aria-label={`Export ${title}`} title={`Export ${title}`} px={iconOnly ? 2 : undefined} disabled={disabled || !rows.length} onClick={show}><LuDownload />{!iconOnly && " Export"}</Button>
    <Dialog.Root open={open} placement="center" scrollBehavior="inside" closeOnInteractOutside={false} onOpenChange={({ open: next }) => { if (!busy) setOpen(next); }}>
      <Portal><Dialog.Backdrop backdropFilter="blur(3px)" /><Dialog.Positioner p={{ base: 2, md: 4 }}><Dialog.Content width="full" maxW={more ? "1400px" : "800px"} maxH="94dvh" borderRadius="xl" overflow="hidden">
        <Dialog.Header bg="brand.solid" color="brand.contrast" px={4} py={2.5} alignItems="center">
          <HStack gap={2}><LuPrinter /><Dialog.Title fontSize="sm">Print / Export</Dialog.Title></HStack>
          <Button ms="auto" size="sm" variant="outline" bg="bg.panel" color="brand.fg" borderColor="brand.contrast" disabled={busy} onClick={() => setMore((current) => !current)}><LuSlidersHorizontal />{more ? "Fewer options" : "More options"}</Button>
        </Dialog.Header>
        <Dialog.Body p={4} overflowY={more ? { base: "auto", lg: "hidden" } : "auto"}>
          <Grid templateColumns={more ? { base: "1fr", lg: "minmax(360px, 0.8fr) minmax(0, 1.3fr)" } : "1fr"} gap={5}>
            <Box maxH={more ? "calc(94dvh - 180px)" : undefined} overflowY={more ? "auto" : undefined} pe={more ? 2 : 0}>
            <Stack gap={4} asChild><fieldset disabled={busy} style={{ border: 0, minWidth: 0 }}>
              {more && <Box><Text fontSize="xs" fontWeight="medium" mb={2}>Format</Text><Grid templateColumns="repeat(2, minmax(0, 1fr))" gap={1} maxH="190px" overflowY="auto">{available.map((item) => <Button key={item.id} variant="outline" height="auto" py={2} px={2} justifyContent="flex-start" textAlign="left" borderColor={format === item.id ? "brand.solid" : "transparent"} bg={format === item.id ? "blue.subtle" : undefined} onClick={() => setFormat(item.id)}><LuFileText /><Box minW={0}><Text fontSize="xs" fontWeight="semibold">{item.label}</Text><Text fontSize="10px" color="fg.muted" whiteSpace="normal">{item.detail}</Text></Box></Button>)}</Grid></Box>}
              <Field.Root><Field.Label>Report title</Field.Label><Input value={reportTitle} onChange={(event) => setReportTitle(event.target.value)} /></Field.Root>
              {canFilterCancellation && <Field.Root><Field.Label>Export data</Field.Label><NativeSelect.Root size="sm"><NativeSelect.Field value={cancelledRecords} onChange={(event) => setCancelledRecords(event.target.value as CancelledRecords)}>
                <option value="include">All data (including cancelled)</option><option value="exclude">Except cancelled</option>
              </NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root><Field.HelperText>{exportRows.length} record(s) will be exported.</Field.HelperText></Field.Root>}
              {more && <Field.Root><Field.Label>File name</Field.Label><Input size="sm" value={fileName} onChange={(event) => setFileName(event.target.value)} /></Field.Root>}
              {more && <>
              <Field.Root><Field.Label>Records</Field.Label><NativeSelect.Root><NativeSelect.Field value={scope} onChange={(event) => setScope(event.target.value)}><option value="results">All current results ({resultRows.length})</option><option value="page">Current page ({currentPageRows.length})</option><option value="selected">Selected records ({selectedRows.length})</option></NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
              {scope === "selected" && <Box maxH="180px" overflow="auto" borderWidth="1px" p={2}>{rows.map((row, index) => cancellationPolicy === "exclude" && isCancelledRecord(row) ? null : <Checkbox.Root key={index} display="flex" checked={selected.includes(index)} onCheckedChange={({ checked }) => setSelected((current) => checked ? [...current, index] : current.filter((item) => item !== index))}><Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label>#{index + 1} {textValue(columns[0]?.render?.(row) ?? String((row as Record<string, unknown>)[columns[0]?.key] ?? ""))}</Checkbox.Label></Checkbox.Root>)}</Box>}
              </>}
              <Box as="fieldset" borderWidth="1px" borderRadius="lg" p={3} minW={0}>
                <Text as="legend" fontSize="xs" fontWeight="semibold" px={1}>Columns</Text>
                <HStack justify="space-between" mb={2}><Checkbox.Root size="sm" checked={chosen.length === columns.length ? true : chosen.length ? "indeterminate" : false} onCheckedChange={({ checked }) => setChosen(checked ? columns.map((col) => col.key) : [])}><Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label fontSize="xs">All columns</Checkbox.Label></Checkbox.Root><Text fontSize="xs" color="fg.muted">{chosen.length} / {columns.length}</Text></HStack>
                <Grid templateColumns={{ base: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))" }} gap={2} maxH="220px" overflowY="auto">{columns.map((col) => <Checkbox.Root size="sm" key={col.key} alignItems="start" checked={chosen.includes(col.key)} onCheckedChange={({ checked }) => setChosen((current) => checked ? [...current, col.key] : current.filter((item) => item !== col.key))}><Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label fontSize="xs">{col.header}</Checkbox.Label></Checkbox.Root>)}</Grid>
              </Box>
              <Box as="fieldset" borderWidth="1px" borderRadius="lg" p={3} minW={0}><Text as="legend" fontSize="xs" fontWeight="semibold" px={1}>On the page</Text>
                <Grid templateColumns={{ base: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))" }} gap={2} mb={3}>
                  {([['showSummary', 'Summary'], ['printDateTime', 'Print date & time'], ['printUser', 'Printed by (user)'], ['pageNumbers', 'Page numbers'], ['colors', 'Colours'], ['borders', 'Cell borders'], ['boldHeadings', 'Bold headings'], ['repeatHeader', 'Repeat column headings']] as const).map(([setting, label]) => <Checkbox.Root size="sm" key={setting} alignItems="start" checked={appearance[setting]} onCheckedChange={({ checked }) => setAppearance((current) => ({ ...current, [setting]: !!checked }))}><Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label fontSize="xs">{label}</Checkbox.Label></Checkbox.Root>)}
                </Grid>
              <HStack gap={3} flexWrap="wrap">
              <Field.Root width="auto" flexDirection="row" alignItems="center"><Field.Label fontSize="xs" whiteSpace="nowrap">Font size</Field.Label><NativeSelect.Root size="sm" width="110px"><NativeSelect.Field value={appearance.fontSize} onChange={(event) => setAppearance((current) => ({ ...current, fontSize: event.target.value as ExportAppearance["fontSize"] }))}>{["small", "normal", "large"].map((size) => <option key={size}>{size}</option>)}</NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
              <Field.Root width="auto" flexDirection="row" alignItems="center"><Field.Label fontSize="xs">Page</Field.Label><NativeSelect.Root size="sm" width="140px"><NativeSelect.Field value={orientation} onChange={(event) => setOrientation(event.target.value as "portrait" | "landscape")}><option value="landscape">Landscape</option><option value="portrait">Portrait</option></NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
              </HStack></Box>
              {more && <Box as="fieldset" borderWidth="1px" borderRadius="lg" p={3} minW={0}><Stack gap={3}>
              <Text fontWeight="semibold">Row and column formatting</Text>
              <Field.Root><Field.Label>Export row numbers</Field.Label><Input placeholder="e.g. 1, 3-5" value={styleRows} onChange={(event) => setStyleRows(event.target.value)} /><Field.HelperText>Numbers refer to the chosen export records.</Field.HelperText></Field.Root>
              <Field.Root><Field.Label>Format column</Field.Label><NativeSelect.Root><NativeSelect.Field value={styleColumn} onChange={(event) => setStyleColumn(event.target.value)}><option value="">None</option>{activeColumns.map((col) => <option key={col.key} value={col.key}>{col.header}</option>)}</NativeSelect.Field><NativeSelect.Indicator /></NativeSelect.Root></Field.Root>
              <Checkbox.Root checked={bold} onCheckedChange={({ checked }) => setBold(!!checked)}><Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label>Bold values</Checkbox.Label></Checkbox.Root>
              <HStack><Field.Root><Field.Label>Text colour</Field.Label><Input type="color" value={color} onChange={(event) => setColor(event.target.value)} /></Field.Root><Field.Root><Field.Label>Fill colour</Field.Label><Input type="color" value={background} onChange={(event) => setBackground(event.target.value)} /></Field.Root></HStack>
              <Button size="xs" variant="outline" onClick={() => { setStyleRows(""); setStyleColumn(""); }}>Clear formatting</Button>
              </Stack></Box>}
            </fieldset></Stack></Box>
            {more && <Box minW={0}><HStack justify="space-between" mb={3}><Text fontSize="sm" fontWeight="semibold">Report preview</Text><Text fontSize="xs" color="fg.muted">First 100 rows / Changes update automatically</Text></HStack><iframe title="Export live preview" sandbox="" srcDoc={preview} style={{ width: "100%", height: "calc(94dvh - 220px)", minHeight: "240px", border: "1px solid #cbd5e1", borderRadius: "6px", background: "white" }} /></Box>}
          </Grid>
        </Dialog.Body>
        <Dialog.Footer px={4} py={3} borderTopWidth="1px" justifyContent="space-between" flexWrap="wrap" gap={2}>
          <Checkbox.Root size="sm" checked={remember} disabled={busy} onCheckedChange={({ checked }) => setRemember(!!checked)}><Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label fontSize="xs">Remember these choices</Checkbox.Label></Checkbox.Root>
          <HStack flexWrap="wrap" gap={2}>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
            {canPrint && <><Button size="sm" variant="outline" disabled={busy || !activeColumns.length || !exportRows.length} onClick={() => void run("print")}><LuPrinter /> Print</Button><Button size="sm" variant="outline" disabled={busy || !activeColumns.length || !exportRows.length} onClick={() => void run("pdf")}><LuFileText /> PDF</Button></>}
            {canExport && <Button size="sm" bg="brand.solid" color="brand.contrast" disabled={busy || !activeColumns.length || !exportRows.length} onClick={() => void run("xlsx")}><LuFileSpreadsheet /> Excel</Button>}
            {more && !["print", "pdf", "xlsx"].includes(format) && <Button size="sm" loading={busy} disabled={!activeColumns.length || !exportRows.length} onClick={() => void run()}>{format === "copy" ? "Copy" : "Download " + format.toUpperCase()}</Button>}
            {busy && <Text fontSize="xs" role="status">Preparing export…</Text>}
          </HStack>
          {error && <Text width="full" role="status" fontSize="sm">{error}</Text>}
        </Dialog.Footer>
      </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>
  </>;
}
