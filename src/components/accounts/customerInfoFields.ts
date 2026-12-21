import { z } from "zod";
import type { FieldConfig, FormValues } from "@/components/form";
import type { CustomerInfoInput } from "@/services/customerInfoService";
import { paymentRowSchema } from "@/lib/vendorPaymentValidation";

export const customerTextFields = [
  ["customerName", "Customer Name", 100], ["surName", "Surname", 25], ["lastName", "Last Name", 25],
  ["acctCode", "Account Code", 12], ["mobileNo", "Mobile No", 14], ["phoneNo", "Phone No", 20],
  ["emailId", "Email", 50], ["address1", "Address 1", 40], ["address2", "Address 2", 40],
  ["area", "Area", 25], ["city", "City", 25], ["state", "State", 25], ["pinCode", "Pincode", 10],
  ["stateCode", "State Code", 2], ["gstNumber", "GST Number", 15], ["privilegeId", "Privilege ID", 15],
  ["billType", "Bill Type", 2], ["invoiceType", "Invoice Type", 2], ["brefNo", "Reference No", 20],
  ["companyCode", "Company Code", 3], ["costCode", "Cost Code", 3], ["costId", "Cost ID", 3],
] as const;
export const customerInfoFields: FieldConfig[] = [
  ...customerTextFields.map(([name, label, maxLength]): FieldConfig => {
    const digitsOnly = ["mobileNo", "phoneNo", "pinCode", "stateCode"].includes(name);
    return { name, label, maxLength, digitsOnly, uppercase: name !== "emailId", type: name === "emailId" ? "email" : "text", required: name === "customerName",
      schema: z.string().trim().max(maxLength).refine((value) => name !== "customerName" || !!value, "Customer name is required")
        .refine((value) => !digitsOnly || /^\d*$/.test(value), `${label} must contain only digits`)
        .refine((value) => !value || name !== "mobileNo" || value.length >= 10, "Enter 10 to 14 digits")
        .refine((value) => !value || name !== "phoneNo" || value.length >= 7, "Enter 7 to 20 digits")
        .refine((value) => !value || name !== "emailId" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email")
        .refine((value) => !value || name !== "gstNumber" || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(value), "Enter a valid 15-character GST number"),
    };
  }),
  ...([['dtOfBirth', 'Date of Birth'], ['dtOfWedding', 'Wedding Date']] as const).map(([name, label]): FieldConfig => ({ name, label, type: "date", schema: z.union([z.literal(""), paymentRowSchema.shape.paymentDate]) })),
  { name: "cashId", label: "Cash ID", type: "number", schema: z.union([z.literal(""), z.coerce.number().int().min(0).max(2147483647)]) },
];
export function customerInfoDefaults(source?: Partial<CustomerInfoInput>, costId?: string): FormValues {
  return Object.fromEntries(customerInfoFields.map(({ name }) => [name, source?.[name as keyof CustomerInfoInput] ?? (name === "costId" ? costId ?? "" : "")]));
}
export function customerInfoInput(values: FormValues): CustomerInfoInput {
  const result: Record<string, unknown> = {};
  for (const [name] of customerTextFields) {
    const value = String(values[name] ?? "").trim();
    result[name] = name === "emailId" ? value : value.toUpperCase();
  }
  result.gstNumber = result.gstNumber || null;
  result.costId = result.costId || null;
  result.dtOfBirth = values.dtOfBirth || null;
  result.dtOfWedding = values.dtOfWedding || null;
  result.cashId = values.cashId === "" || values.cashId == null ? null : Number(values.cashId);
  return result as unknown as CustomerInfoInput;
}
