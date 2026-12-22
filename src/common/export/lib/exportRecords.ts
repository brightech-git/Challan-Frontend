export type CancelledRecords = "include" | "exclude";

export function isCancelledRecord(row: unknown): boolean {
  if (!row || typeof row !== "object") return false;
  const record = row as Record<string, unknown>;
  const status = String(record.paymentStatus ?? "").trim().toLowerCase();
  return record.cancelled === true || String(record.billStatus ?? "").trim().toUpperCase() === "Y"
    || status === "cancelled" || status === "canceled";
}
export function hasCancellationFields(rows: unknown[]): boolean {
  return rows.some((row) => !!row && typeof row === "object"
    && ["billStatus", "paymentStatus", "cancelled"].some((key) => key in row));
}
export function filterExportRecords<T>(rows: T[], cancelled: CancelledRecords): T[] {
  return cancelled === "exclude" ? rows.filter((row) => !isCancelledRecord(row)) : rows;
}
