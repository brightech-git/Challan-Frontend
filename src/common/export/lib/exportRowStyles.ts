import type { ExportData, ExportRowStyle } from "../types/exportTypes";

const hexColor = (value?: string) => value && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined;
export function sanitizeExportStyle(style?: ExportRowStyle): ExportRowStyle {
  return { ...(typeof style?.bold === "boolean" ? { bold: style.bold } : {}),
    ...(hexColor(style?.color) ? { color: style!.color } : {}),
    ...(hexColor(style?.background) ? { background: style!.background } : {}) };
}
export function exportCellStyle(data: ExportData, row: number, column: number): ExportRowStyle {
  if (row < 0 || row >= data.rows.length || !data.columns[column]) return {};
  return { ...sanitizeExportStyle(data.columnStyles?.[data.columns[column].key]), ...exportRowStyle(data, row) };
}
export function exportRowStyle(data: ExportData, index: number): ExportRowStyle {
  if (index < 0 || index >= data.rows.length) return {};
  return sanitizeExportStyle(data.rowStyles?.[index]);
}
export function rowStyleCss(data: ExportData, index: number, column?: number) {
  const style = column == null ? exportRowStyle(data, index) : exportCellStyle(data, index, column);
  return [style.bold == null ? "" : `font-weight:${style.bold ? 700 : 400}`, style.color ? `color:${style.color}` : "", style.background ? `background-color:${style.background}` : ""].filter(Boolean).join(";");
}
/** User-facing row numbers are 1-based and refer to the current export order. */
export function parseExportRowNumbers(value: string, count: number): number[] {
  const result = new Set<number>();
  if (!value.trim()) throw new Error("Enter row numbers, for example 1, 3-5.");
  for (const part of value.split(",")) {
    const match = part.trim().match(/^([1-9]\d*)(?:\s*-\s*([1-9]\d*))?$/);
    if (!match) throw new Error("Use row numbers or ranges, for example 1, 3-5.");
    const from = Number(match[1]), to = Number(match[2] ?? match[1]);
    if (from > to || to > count) throw new Error(`Choose rows between 1 and ${count}.`);
    for (let row = from; row <= to; row++) result.add(row - 1);
  }
  return [...result];
}
