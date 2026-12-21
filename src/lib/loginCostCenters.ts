import type { FinanceMasterRow } from "@/services/financeMasterService";
export function loginCostCenters(centers: FinanceMasterRow[], centLogin?: string | null, userCostId?: string | null) {
  const assigned = new Set((userCostId ?? "").split(",").map((id) => id.trim().toUpperCase()).filter(Boolean));
  return centers.filter((row) => row.active === "Y" && !!row.costId
    && (centLogin?.trim().toUpperCase() === "Y" || assigned.has(row.costId!.trim().toUpperCase())));
}
