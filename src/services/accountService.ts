import { apiClient, unwrap } from "@/lib/api/client";
import { ACCOUNT_DETAILS, VENDOR_PAYMENT } from "@/lib/api/endpoints";
import { normalizePartyId } from "@/lib/accountValidation";
import { ACCOUNT_ADDRESS_FIELDS } from "@/lib/accountAddressFields";
import type {
  AccountDetails,
  AccountDetailsInput,
  AccountKind,
  VendorPayment,
  VendorPaymentFilters,
  VendorPaymentInput,
  VendorPaymentBulkInput,
} from "@/types";

type AccountRow = Omit<AccountDetails, "partyId" | "partyName"> & {
  companyId?: string;
  companyName?: string;
  vendorId?: string;
  vendorName?: string;
};

function fromRow(kind: AccountKind, row: AccountRow): AccountDetails {
  return {
    sno: row.sno,
    partyId: row[`${kind}Id`] ?? "",
    partyName: row[`${kind}Name`] ?? "",
    accountNo: row.accountNo,
    branchName: row.branchName,
    bankName: row.bankName,
    ifscNo: row.ifscNo,
    paymentMode: row.paymentMode,
    active: row.active,
    ...(kind === "company" ? Object.fromEntries(ACCOUNT_ADDRESS_FIELDS.map(([key]) => [key, row[key] ?? null])) : {}),
  };
}

function toRow(kind: AccountKind, { partyId, partyName, ...rest }: AccountDetailsInput) {
  for (const [key] of ACCOUNT_ADDRESS_FIELDS) {
    if (kind === "vendor") delete rest[key];
    else rest[key] = rest[key]?.trim() || null;
  }
  return { ...rest, [`${kind}Id`]: normalizePartyId(partyId), [`${kind}Name`]: partyName };
}

export const accountDetailsService = {
  async getAll(kind: AccountKind, search?: string) {
    const rows = await unwrap<AccountRow[]>(
      apiClient.get(ACCOUNT_DETAILS.ROOT(kind), { params: search ? { search } : undefined })
    );
    return rows.map((row) => fromRow(kind, row));
  },
  async create(kind: AccountKind, input: AccountDetailsInput) {
    const row = await unwrap<AccountRow>(apiClient.post(ACCOUNT_DETAILS.ROOT(kind), toRow(kind, input)));
    return fromRow(kind, row);
  },
  async update(kind: AccountKind, { sno }: AccountDetails, input: AccountDetailsInput) {
    const row = await unwrap<AccountRow>(apiClient.put(ACCOUNT_DETAILS.BY_ID(kind, sno), toRow(kind, input)));
    return fromRow(kind, row);
  },
  remove(kind: AccountKind, sno: number) {
    return apiClient.delete(ACCOUNT_DETAILS.BY_ID(kind, sno));
  },
};

export const vendorPaymentService = {
  cancel(sno: number, cancelRemarks: string) {
    return unwrap<VendorPayment>(apiClient.post(VENDOR_PAYMENT.CANCEL(sno), { cancelRemarks: cancelRemarks.trim() }));
  },
  cancelGroup(uniqueKey: string, cancelRemarks: string) {
    return unwrap<VendorPayment[]>(apiClient.post(VENDOR_PAYMENT.CANCEL_GROUP(uniqueKey), null, {
      params: { cancelRemarks: cancelRemarks.trim() },
    }));
  },
  createBulk(input: VendorPaymentBulkInput) {
    return unwrap<VendorPayment[]>(apiClient.post(VENDOR_PAYMENT.BULK, {
      ...input, companyId: normalizePartyId(input.companyId), chequeNo: input.chequeNo.trim(), payments: input.payments.map((payment) => ({ ...payment, vendorId: normalizePartyId(payment.vendorId) })),
    }));
  },
  getAll(filters: VendorPaymentFilters) {
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
    return unwrap<VendorPayment[]>(apiClient.get(VENDOR_PAYMENT.ROOT, { params }));
  },
  create(input: VendorPaymentInput) {
    return unwrap<VendorPayment>(apiClient.post(VENDOR_PAYMENT.ROOT, {
      ...input, companyId: normalizePartyId(input.companyId), vendorId: normalizePartyId(input.vendorId),
    }));
  },
  update(sno: number, input: VendorPaymentInput) {
    return unwrap<VendorPayment>(apiClient.put(VENDOR_PAYMENT.BY_ID(sno), {
      ...input, companyId: normalizePartyId(input.companyId), vendorId: normalizePartyId(input.vendorId),
    }));
  },
  remove(sno: number) {
    return apiClient.delete(VENDOR_PAYMENT.BY_ID(sno));
  },
};
