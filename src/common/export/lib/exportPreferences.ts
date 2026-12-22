import { sanitizeExportStyle } from "./exportRowStyles";
import { EXPORT_FORMATS, type ExportAppearance, type ExportFormat, type ExportRowStyle } from "../types/exportTypes";
import type { CancelledRecords } from "./exportRecords";

export const DEFAULT_EXPORT_APPEARANCE: ExportAppearance = {
  companyHeader: true, printDateTime: true, printUser: true, pageNumbers: true,
  colors: true, borders: true, boldHeadings: true, repeatHeader: true,
  showTotals: true, showSummary: true, fontSize: "normal",
};
export type ExportScope = "results" | "page" | "selected" | "all";
export interface ExportPreferences {
  remember: boolean;
  columns: string[];
  appearance: ExportAppearance;
  orientation: "portrait" | "landscape";
  scope: ExportScope;
  fileName: string;
  titleOverride?: string;
  format?: ExportFormat;
  columnStyles?: Record<string, ExportRowStyle>;
  cancelledRecords?: CancelledRecords;
}
export function exportPreferenceKey(report: string, userId: number, companyId: string, costId: string) {
  return `erp.export.v1:${[userId, companyId, costId, report].map((value) => encodeURIComponent(String(value))).join("/")}`;
}
export function readExportPreferences(storage: Pick<Storage, "getItem">, key: string): Partial<ExportPreferences> {
  try {
    const value: unknown = JSON.parse(storage.getItem(key) ?? "null");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const saved = value as Record<string, unknown>;
    if (saved.remember === false) return { remember: false };
    const result: Partial<ExportPreferences> = { remember: true };
    if (EXPORT_FORMATS.some((format) => format.id === saved.format)) result.format = saved.format as ExportFormat;
    if (Array.isArray(saved.columns) && saved.columns.every((column) => typeof column === "string")) result.columns = saved.columns;
    if (saved.orientation === "portrait" || saved.orientation === "landscape") result.orientation = saved.orientation;
    if (["results", "page", "selected", "all"].includes(String(saved.scope))) result.scope = saved.scope as ExportScope;
    if (saved.cancelledRecords === "include" || saved.cancelledRecords === "exclude") result.cancelledRecords = saved.cancelledRecords;
    if (typeof saved.fileName === "string" && saved.fileName.length <= 120) result.fileName = saved.fileName;
    if (typeof saved.titleOverride === "string" && saved.titleOverride.length <= 500) result.titleOverride = saved.titleOverride;
    if (saved.columnStyles && typeof saved.columnStyles === "object" && !Array.isArray(saved.columnStyles)) {
      result.columnStyles = Object.fromEntries(Object.entries(saved.columnStyles).filter(([, style]) => !!style && typeof style === "object" && !Array.isArray(style)).map(([key, style]) => [key, sanitizeExportStyle(style as ExportRowStyle)]));
    }
    const appearance = { ...DEFAULT_EXPORT_APPEARANCE };
    if (saved.appearance && typeof saved.appearance === "object") {
      const source = saved.appearance as Record<string, unknown>;
      for (const name of Object.keys(appearance) as (keyof ExportAppearance)[]) {
        if (name !== "fontSize" && typeof source[name] === "boolean") appearance[name] = source[name];
      }
      if (["small", "normal", "large"].includes(String(source.fontSize))) appearance.fontSize = source.fontSize as ExportAppearance["fontSize"];
    }
    result.appearance = appearance;
    return result;
  } catch { return {}; }
}
export function writeExportPreferences(storage: Pick<Storage, "setItem">, key: string, preferences: ExportPreferences) {
  // Unchecking Remember discards the saved choices rather than restoring stale ones later.
  storage.setItem(key, JSON.stringify(preferences.remember ? preferences : { remember: false }));
}
