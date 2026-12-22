import { z } from "zod";
import { partyIdSchema } from "./accountValidation";

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).transform((value) => value || null);
export const paymentRowSchema = z.object({
  amount: z.string().trim().regex(/^\d{1,16}(\.\d{1,2})?$/, "Enter an amount with at most 16 digits and 2 decimals")
    .refine((value) => /[1-9]/.test(value), "Amount must be greater than zero"),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Payment date is required").refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Enter a valid payment date"),
  paymentMode: z.string().trim().min(1, "Payment mode is required").max(20),
  paymentStatus: z.enum(["Pending", "Success", "Failed", "Cancelled"]),
  transactionRefNo: optionalText(50), chequeNo: optionalText(20), invoiceNo: optionalText(50), remarks: optionalText(250),
});
export const bulkPaymentSchema = z.object({
  companyId: partyIdSchema("Company ID"),
  chequeNo: z.string().trim().min(1, "Cheque number is required").max(20, "Use at most 20 characters"),
  payments: z.array(paymentRowSchema.omit({ chequeNo: true }).extend({ vendorId: partyIdSchema("Vendor ID") })).min(1, "Add at least one payment"),
});

/** Company and cheque are sent once; each payment has its own vendor. */
export const bulkPaymentEntrySchema = bulkPaymentSchema.extend({
  // The next vendor being entered; added rows retain their own vendor IDs.
  vendorId: z.string().trim().max(3),
}).transform(({ chequeNo, companyId, payments }) => ({
  companyId,
  chequeNo,
  payments,
}));
