import type { ExportData } from "../types/exportTypes";
import { exportAppearance, exportFontSize, exportHeaderLines, exportRows, exportSummary, exportFooterParts } from "./exportLayout";
import { exportCellStyle } from "./exportRowStyles";
import { exportTheme } from "./exportTheme";

export async function excelDocument(data: ExportData): Promise<Uint8Array> {
  const XLSX = await import("xlsx-js-style");
  const header = [...exportHeaderLines(data).map((line) => [line]), [data.title], data.columns.map((col) => col.label)];
  const body = exportRows(data);
  const footer = exportFooterParts(data, "");
  const sheet = XLSX.utils.aoa_to_sheet([...header, ...body, ...exportSummary(data).map((line) => [line]), [[footer.left, footer.right].filter(Boolean).join(" | ")]]);
  const view = exportAppearance(data);
  const theme = exportTheme();
  for (let i = 0; i < body.length; i++) for (let j = 0; j < data.columns.length; j++) {
    const cell = sheet[XLSX.utils.encode_cell({ r: header.length + i, c: j })];
    if (!cell) continue;
    const style = exportCellStyle(data, i, j);
    cell.s = { font: { name: "Times New Roman", sz: exportFontSize(data), bold: style.bold, color: { rgb: (style.color ?? theme.text).replace("#", "") } },
      fill: view.colors ? { fgColor: { rgb: (style.background ?? (i % 2 ? theme.stripe : theme.paper)).replace("#", "") } } : undefined,
      border: view.borders ? Object.fromEntries(["top", "bottom", "left", "right"].map((side) => [side, { style: "thin", color: { rgb: theme.border.slice(1) } }])) : undefined,
      alignment: { vertical: "top", wrapText: true } };
  }
  data.columns.forEach((_, index) => { const cell = sheet[XLSX.utils.encode_cell({ r: header.length - 1, c: index })]; if (cell) cell.s = { font: { bold: view.boldHeadings, color: { rgb: (view.colors ? theme.headerText : theme.text).slice(1) } }, fill: view.colors ? { fgColor: { rgb: theme.header.slice(1) } } : undefined }; });
  sheet["!cols"] = data.columns.map((col, index) => ({ wch: Math.min(48, body.reduce((width, row) => Math.max(width, String(row[index] ?? "").length + 2), col.label.length + 2)) }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Report");
  return new Uint8Array(XLSX.write(book, { type: "array", bookType: "xlsx" }));
}
