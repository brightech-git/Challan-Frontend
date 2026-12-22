import { apiClient, unwrap } from "@/lib/api/client";
import { PETTY_CASH } from "@/lib/api/endpoints";
import type { CustomerInfoInput, CustomerInfoRow } from "./customerInfoService";
export interface PettyCashRow {
  sno: number; billNo: string; rowSign: string; billDate: string;
  paymentAmount: number | string; receiptAmount: number | string;
  expenseTypeId: number | null; expenseType?: string | null; costId: string; uniqueKey: string;
  billStatus: string; remarks: string | null; billCopy?: string | null; billCopyUrl?: string | null;
  cancelOper?: number | null; cancelRemarks?: string | null; cancelDate?: string | null; cancelTime?: string | null;
  customer?: CustomerInfoRow | null;
}
export interface PettyCashGroup {
  uniqueKey: string; count: number; totalReceipt: string | number; totalPayment: string | number; totalExpenses: string | number;
  customer?: CustomerInfoRow | null; items: PettyCashRow[];
}
export interface PettyCashInput {
  billDate: string; paymentAmount: string; receiptAmount: string; expenseTypeId: number | null; costId: string; remarks: string | null;
}
export interface PettyCashBulk {
  costId: string;
  uniqueKey: null;
  customer?: CustomerInfoInput;
  items: { billDate: string; paymentAmount: string; receiptAmount: string; expenseTypeId: number; remarks?: string | null; billCopy?: File }[];
}
export const pettyCashService = {
  list: async (fromDate: string, toDate: string, costId: string) => {
    if (!costId.trim()) return [];
    const groups = await unwrap<(PettyCashGroup | PettyCashRow)[]>(apiClient.get(PETTY_CASH.ROOT, { params: { costId: costId.trim(), fromDate: fromDate || undefined, toDate: toDate || undefined } }));
    return groups.flatMap((entry): PettyCashRow[] => "items" in entry
      ? entry.items.map((row) => ({ ...row, uniqueKey: row.uniqueKey || entry.uniqueKey, customer: entry.customer }))
      : [entry]);
  },
  createBulk: (input: PettyCashBulk) => {
    const payload = { ...input, items: input.items.map(({ billDate, paymentAmount, receiptAmount, expenseTypeId, remarks }) => ({ billDate, paymentAmount, receiptAmount, expenseTypeId, remarks })) };
    if (!input.items.some((item) => item.billCopy)) return unwrap<{ uniqueKey: string }>(apiClient.post(PETTY_CASH.BULK, payload));
    const body = new FormData();
    body.append("expenses", JSON.stringify(payload));
    input.items.forEach((item, index) => { if (item.billCopy) body.append(`billCopy${index + 1}`, item.billCopy); });
    return unwrap<{ uniqueKey: string }>(apiClient.post(PETTY_CASH.BULK, body, { headers: { "Content-Type": undefined } }));
  },
  update: (row: Pick<PettyCashRow, "sno" | "billNo" | "rowSign">, input: PettyCashInput) => unwrap<PettyCashRow>(apiClient.put(row.rowSign ? PETTY_CASH.BY_ROW(row.billNo, row.rowSign) : PETTY_CASH.BY_ID(row.sno), { ...input, rowSign: row.rowSign })),
  uploadBillCopy: (row: PettyCashRow, file: File) => {
    const body = new FormData();
    body.append("expense", JSON.stringify({ billDate: row.billDate, paymentAmount: String(row.paymentAmount), receiptAmount: String(row.receiptAmount), expenseTypeId: row.expenseTypeId, costId: row.costId, remarks: row.remarks, rowSign: row.rowSign }));
    body.append("billCopy", file);
    return unwrap<PettyCashRow>(apiClient.put(row.rowSign ? PETTY_CASH.BY_ROW(row.billNo, row.rowSign) : PETTY_CASH.BY_ID(row.sno), body, { headers: { "Content-Type": undefined } }));
  },
  remove: (sno: number) => unwrap<void>(apiClient.delete(PETTY_CASH.BY_ID(sno))),
  cancel: (uniqueKey: string, cancelRemarks: string) => unwrap<PettyCashGroup>(apiClient.post(PETTY_CASH.CANCEL(uniqueKey), null, { params: { cancelRemarks: cancelRemarks.trim() } })),
};
