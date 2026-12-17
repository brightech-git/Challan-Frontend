export type ExportValue = string | number | boolean | null;
export interface ExportColumn { key: string; label: string }
export interface ExportRowStyle { bold?: boolean; color?: string; background?: string }
export interface ExportBranding {
  companyName: string;
  phone: string;
  email: string;
  panNo?: string;
  gstNo?: string;
  generatedBy: string;
  generatedAt?: string;
  address?: string[];
  areaCode?: string;
  logo?: { dataUrl: string; sourceUrl: string; width: number; height: number };
}
export interface ExportData {
  title: string;
  columns: ExportColumn[];
  rows: ExportValue[][];
  /** Zero-based data-row positions in this export, excluding headings and totals. */
  rowStyles?: Record<number, ExportRowStyle>;
  /** Column IDs remain stable when the export column order changes. */
  columnStyles?: Record<string, ExportRowStyle>;
  branding?: ExportBranding;
  appearance?: ExportAppearance;
  totals?: Record<string, ExportValue>;
  summary?: string[];
}
export interface ExportAppearance {
  companyHeader: boolean;
  printDateTime: boolean;
  printUser: boolean;
  pageNumbers: boolean;
  colors: boolean;
  borders: boolean;
  boldHeadings: boolean;
  repeatHeader: boolean;
  showTotals: boolean;
  showSummary: boolean;
  fontSize: "small" | "normal" | "large";
}
export type ExportFormat = "xlsx" | "pdf" | "csv" | "tsv" | "txt" | "json" | "xml" | "html" | "rtf" | "copy" | "print";
export interface ExportSettings {
  fileName: string;
  orientation: "portrait" | "landscape";
}
export interface TableExportOptions<T> {
  title: string;
  fileName: string;
  /** Stable master/report identity; unrelated screens must use different keys. */
  preferenceKey?: string;
  getTotals?: (rows: T[]) => Record<string, ExportValue>;
  summary?: string[];
  canExport: boolean;
  canPrint: boolean;
  disabled?: boolean;
  /** Supply a server request without search/pagination to offer All records. */
  getAllRows?: () => Promise<T[]>;
}
export const EXPORT_FORMATS: { id: ExportFormat; label: string; detail: string; extension?: string }[] = [
  { id: "xlsx", label: "Excel", detail: "Formatted workbook", extension: "xlsx" },
  { id: "pdf", label: "PDF", detail: "Paged document", extension: "pdf" },
  { id: "csv", label: "CSV", detail: "Comma-separated", extension: "csv" },
  { id: "tsv", label: "TSV", detail: "Tab-separated", extension: "tsv" },
  { id: "txt", label: "Text", detail: "Aligned plain text", extension: "txt" },
  { id: "json", label: "JSON", detail: "Structured records", extension: "json" },
  { id: "xml", label: "XML", detail: "Structured records", extension: "xml" },
  { id: "html", label: "HTML", detail: "Web table", extension: "html" },
  { id: "rtf", label: "Word / RTF", detail: "Rich text document", extension: "rtf" },
  { id: "copy", label: "Copy", detail: "Paste into a spreadsheet" },
  { id: "print", label: "Print", detail: "Browser print dialog" },
];
