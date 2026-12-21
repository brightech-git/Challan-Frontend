import type { PettyCashRow } from "@/services/pettyCashService";
import { pettyCashCents } from "./pettyCashValidation";

export const pettyCashMoney = (value: bigint) => `${value < BigInt(0) ? "-" : ""}${((value < BigInt(0) ? -value : value) / BigInt(100)).toLocaleString("en-IN")}.${String((value < BigInt(0) ? -value : value) % BigInt(100)).padStart(2, "0")}`;
export function pettyCashTotals(rows: { paymentAmount: string | number; receiptAmount: string | number; billStatus?: string }[]) {
  let payment = BigInt(0), receipt = BigInt(0);
  for (const row of rows) {
    if (row.billStatus === "Y") continue;
    payment += pettyCashCents(row.paymentAmount);
    receipt += pettyCashCents(row.receiptAmount);
  }
  return { payment, receipt, balance: payment - receipt };
}
export function buildPettyCashLedger(rows: PettyCashRow[]) {
  let balance = BigInt(0), previousKey: string | undefined;
  const result = [];
  const ordered = [...rows].sort((a, b) => a.uniqueKey.localeCompare(b.uniqueKey, "en", { numeric: true })
    || String(a.billNo).localeCompare(String(b.billNo), "en", { numeric: true })
    || a.rowSign.localeCompare(b.rowSign, "en", { numeric: true }) || a.sno - b.sno);
  for (const [index, row] of ordered.entries()) {
    if (previousKey !== row.uniqueKey) { balance = BigInt(0); previousKey = row.uniqueKey; }
    const receipt = pettyCashCents(row.receiptAmount), payment = pettyCashCents(row.paymentAmount);
    if (row.billStatus !== "Y") balance += payment - receipt;
    result.push({ ...row, index: index + 1, receipt: pettyCashMoney(receipt), payment: pettyCashMoney(payment), balance: pettyCashMoney(balance) });
  }
  return result;
}
