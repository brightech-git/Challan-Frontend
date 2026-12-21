import { apiClient, unwrap } from "@/lib/api/client";
import { COST_CENTRE, EXPENSE_TYPE } from "@/lib/api/endpoints";

export type FinanceMasterKind = "cost" | "expense";
export type FinanceMasterRow = Record<string, unknown> & { costId?: string; expenseTypeId?: number; costName?: string; expenseType?: string };
const root = (kind: FinanceMasterKind) => kind === "cost" ? COST_CENTRE.ROOT : EXPENSE_TYPE.ROOT;
const byId = (kind: FinanceMasterKind, row: FinanceMasterRow) => kind === "cost" ? COST_CENTRE.BY_ID(row.costId!) : EXPENSE_TYPE.BY_ID(row.expenseTypeId!);
export const financeMasterService = {
  list: (kind: FinanceMasterKind) => unwrap<FinanceMasterRow[]>(apiClient.get(root(kind))),
  save: (kind: FinanceMasterKind, row: FinanceMasterRow | null, input: Record<string, unknown>) => unwrap<FinanceMasterRow>(row
    ? apiClient.put(byId(kind, row), input) : apiClient.post(root(kind), input)),
  remove: (kind: FinanceMasterKind, row: FinanceMasterRow) => unwrap<unknown>(apiClient.delete(byId(kind, row))),
};
