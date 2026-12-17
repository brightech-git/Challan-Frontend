import { apiClient, unwrap } from "@/lib/api/client";
import { REPORTS } from "@/lib/api/endpoints";
import type { VendorTransactionFilters, VendorTransactionRow } from "@/types/vendorTransactionReport";

export const vendorTransactionReportService = {
  getAll(filters: VendorTransactionFilters, signal?: AbortSignal) {
    const params = Object.fromEntries(
      Object.entries(filters).flatMap(([key, value]) => value?.trim() ? [[key, value.trim()]] : [])
    );
    return unwrap<VendorTransactionRow[]>(
      apiClient.get(REPORTS.TRANSFER_LETTER, { params, signal })
    );
  },
};
