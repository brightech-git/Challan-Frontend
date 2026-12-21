import { z } from "zod";
import type { FieldConfig } from "./types";

const pages = new Set(["/dashboard/company", "/dashboard/metal-master", "/dashboard/copy-labels", "/dashboard/cost-center", "/dashboard/expense-types", "/dashboard/challan-format"]);
const limits: Record<string, Record<string, number>> = {
  "/dashboard/company": { companyId: 3, companyName: 50, address1: 50, address2: 50, area: 255, city: 255, email: 50, panNo: 10, gstNo: 30, cinNo: 30, tanNo: 255, shortKey: 255 },
  "/dashboard/metal-master": { metalId: 1, metalName: 30, tType: 1 },
};

export function masterFieldRules(fields: FieldConfig[], path: string): FieldConfig[] {
  if (!pages.has(path)) return fields;
  return fields.map((field) => {
    if (field.type === "number") return { ...field, schema: (field.schema ?? z.coerce.number()).refine((value) =>
      typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 2147483647, "Enter a non-negative whole number") };
    if (field.type !== "text") return field;
    const phone = /^(phone|mobile|mobileNo)$/i.test(field.name);
    const pin = /pincode/i.test(field.name);
    const uppercase = !phone && !pin && !["ipAddress", "serverName"].includes(field.name);
    const max = phone ? (/mobile/i.test(field.name) ? 10 : 15) : field.maxLength ?? limits[path]?.[field.name];
    let text = z.string().trim();
    if (field.required) text = text.min(1, `${field.label} is required`);
    if (max) text = text.max(max, `Use at most ${max} characters`);
    const schema = text.transform((value) => uppercase ? value.toUpperCase() : value)
      .refine((value) => !phone || !value || (/^\d+$/.test(value) && (/mobile/i.test(field.name) ? value.length === 10 : value.length >= 7)), phone ? "Enter a valid numeric phone/mobile number" : "Invalid value")
      .refine((value) => !pin || /^\d*$/.test(value), "Pincode must contain only digits");
    return { ...field, uppercase, maxLength: max, digitsOnly: phone || pin || field.digitsOnly,
      schema: field.schema ? schema.pipe(field.schema) : schema };
  });
}
