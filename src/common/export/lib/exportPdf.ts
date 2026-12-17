import type { ExportData, ExportSettings } from "../types/exportTypes";
import { exportAppearance, exportFontSize, exportHeaderLines, exportRows, exportFooterParts } from "./exportLayout";
import { exportCellStyle } from "./exportRowStyles";
import { EXPORT_FONT_FILES } from "./exportFonts";
import { exportTheme } from "./exportTheme";

export async function pdfDocument(data: ExportData, settings: ExportSettings): Promise<Uint8Array> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setProperties({ title: data.title, subject: settings.fileName });
  for (const [weight, url] of Object.entries(EXPORT_FONT_FILES)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load report font.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    doc.addFileToVFS(`${weight}.ttf`, btoa(binary));
    doc.addFont(`${weight}.ttf`, "Report", weight === "bold" ? "bold" : "normal");
  }
  const view = exportAppearance(data);
  const theme = exportTheme();
  const body = exportRows(data).map((row) => row.map((value) => value == null ? "" : String(value)));
  const tableWidth = doc.internal.pageSize.getWidth() - 56;
  const baseFontSize = exportFontSize(data);
  doc.setFont("Report", "bold");
  doc.setFontSize(baseFontSize);
  const widths = data.columns.map((column, index) => {
    const headerWidth = Math.max(...column.label.split(/\s+/).map((word) => doc.getTextWidth(word)), 12);
    const compact = /(?:^id$|id$|date|weight|wt$|rate|amount|amt$|total|value|percent|code|type|mode|status)/i.test(column.key)
      || data.rows.every((row) => row[index] == null || typeof row[index] === "number");
    const valueWidth = body.reduce((width, row) => Math.max(width, ...row[index].split(/\r?\n/).map((line) => doc.getTextWidth(line))), 0);
    return Math.max(headerWidth, compact ? valueWidth : Math.min(125, valueWidth)) + 8;
  });
  const naturalWidth = widths.reduce((sum, width) => sum + width, 0) || 1;
  const scale = Math.min(1, tableWidth / naturalWidth);
  const columnStyles = Object.fromEntries(widths.map((width, index) => [index, { cellWidth: width * tableWidth / naturalWidth }]));
  const heading = [...exportHeaderLines(data), data.title];
  doc.setFont("Report", "bold"); doc.setFontSize(12);
  const lines = doc.splitTextToSize(heading.join("\n"), doc.internal.pageSize.getWidth() - 56);
  doc.text(lines, 28, 30);
  autoTable(doc, {
    head: [data.columns.map((col) => col.label)], body,
    tableWidth, columnStyles,
    startY: 36 + lines.length * 14, margin: { left: 28, right: 28, bottom: 40 },
    showHead: view.repeatHeader ? "everyPage" : "firstPage",
    styles: { font: "Report", fontSize: baseFontSize * scale, cellPadding: 4 * scale, overflow: "linebreak", lineWidth: view.borders ? 0.3 : 0, lineColor: theme.border, textColor: theme.text },
    headStyles: { fillColor: view.colors ? theme.header : theme.paper, textColor: view.colors ? theme.headerText : theme.text, fontStyle: view.boldHeadings ? "bold" : "normal" },
    alternateRowStyles: { fillColor: view.colors ? theme.stripe : theme.paper },
    didParseCell: (cell) => {
      if (cell.section !== "body") return;
      const style = exportCellStyle(data, cell.row.index, cell.column.index);
      if (style.bold) cell.cell.styles.fontStyle = "bold";
      if (style.color) cell.cell.styles.textColor = style.color;
      if (style.background && view.colors) cell.cell.styles.fillColor = style.background;
    },
    horizontalPageBreak: false,
    rowPageBreak: "avoid",
  });
  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page); doc.setFont("Report", "normal"); doc.setFontSize(8);
    const footer = exportFooterParts(data, `Page ${page} of ${doc.getNumberOfPages()}`);
    const width = doc.internal.pageSize.getWidth(), y = doc.internal.pageSize.getHeight() - 18;
    if (view.showSummary) doc.text(`${data.rows.length} records`, 28, y - 12);
    doc.text(footer.left, 28, y); doc.text(footer.center, width / 2, y, { align: "center" }); doc.text(footer.right, width - 28, y, { align: "right" });
  }
  return new Uint8Array(doc.output("arraybuffer"));
}
