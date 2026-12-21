import { z } from "zod";
import { paymentRowSchema } from "./vendorPaymentValidation";

export const pettyCashCents = (value: string | number) => {
  const [whole, fraction = ""] = String(value).split(".");
  return BigInt(whole || "0") * BigInt(100) + BigInt((fraction + "00").slice(0, 2));
};
export const pettyCashAmountSchema = z.string().trim().regex(/^\d{1,16}(\.\d{1,2})?$/, "Enter a non-negative amount with up to 2 decimal places");
export const pettyCashPaymentSchema = pettyCashAmountSchema.refine((value) => pettyCashCents(value) > BigInt(0), "Payment amount must be more than 0");
export const pettyCashReceiptSchema = z.string().trim().transform((value) => value || "0.00").pipe(pettyCashAmountSchema);
export const pettyCashEntrySchema = z.object({
  billDate: paymentRowSchema.shape.paymentDate,
  paymentAmount: pettyCashPaymentSchema,
  receiptAmount: pettyCashReceiptSchema,
  remarks: z.string().trim().max(500),
}).refine((row) => pettyCashCents(row.receiptAmount) <= pettyCashCents(row.paymentAmount), {
  message: "Receipt amount cannot exceed payment amount", path: ["receiptAmount"],
});
