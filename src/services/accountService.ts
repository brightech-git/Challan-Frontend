import { apiClient, unwrap } from "@/lib/api/client";
import { ACCOUNT_DETAILS, VENDOR_PAYMENT } from "@/lib/api/endpoints";
import type {
  AccountDetails,
  AccountDetailsInput,
  AccountKind,
  VendorPayment,
  VendorPaymentFilters,
  VendorPaymentInput,
} from "@/types";

type AccountRow = Omit<AccountDetails, "partyId" | "partyName"> & {
  companyId?: number;
  companyName?: string;
  vendorId?: number;
  vendorName?: string;
};

function fromRow(kind: AccountKind, row: AccountRow): AccountDetails {
  return {
    sno: row.sno,
    partyId: row[`${kind}Id`] as number,
    partyName: row[`${kind}Name`] ?? "",
    accountNo: row.accountNo,
    branchName: row.branchName,
    bankName: row.bankName,
    ifscNo: row.ifscNo,
    paymentMode: row.paymentMode,
    active: row.active,
  };
}

function toRow(kind: AccountKind, partyId: number, { partyName, ...rest }: AccountDetailsInput) {
  return { ...rest, [`${kind}Id`]: partyId, [`${kind}Name`]: partyName };
}

const nameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * The backend requires a company/vendor id but doesn't generate one. A known
 * name keeps its id; a new name gets the next free one. Ids still used by
 * payments count as taken, so an old payment never shows a new party's name.
 */
async function assignPartyId(kind: AccountKind, partyName: string) {
  const [accounts, payments] = await Promise.all([
    accountDetailsService.getAll(kind),
    vendorPaymentService.getAll({}),
  ]);
  const known = accounts.find((row) => nameKey(row.partyName) === nameKey(partyName));
  if (known) return known.partyId;
  const taken = [...accounts.map((row) => row.partyId), ...payments.map((row) => row[`${kind}Id`])];
  return taken.reduce((highest, id) => Math.max(highest, id), 0) + 1;
}

export const accountDetailsService = {
  async getAll(kind: AccountKind, search?: string) {
    const rows = await unwrap<AccountRow[]>(
      apiClient.get(ACCOUNT_DETAILS.ROOT(kind), { params: search ? { search } : undefined })
    );
    return rows.map((row) => fromRow(kind, row));
  },
  async create(kind: AccountKind, input: AccountDetailsInput) {
    const partyId = await assignPartyId(kind, input.partyName);
    return apiClient.post(ACCOUNT_DETAILS.ROOT(kind), toRow(kind, partyId, input));
  },
  update(kind: AccountKind, { sno, partyId }: AccountDetails, input: AccountDetailsInput) {
    return apiClient.put(ACCOUNT_DETAILS.BY_ID(kind, sno), toRow(kind, partyId, input));
  },
  remove(kind: AccountKind, sno: number) {
    return apiClient.delete(ACCOUNT_DETAILS.BY_ID(kind, sno));
  },
};

export const vendorPaymentService = {
  getAll(filters: VendorPaymentFilters) {
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
    return unwrap<VendorPayment[]>(apiClient.get(VENDOR_PAYMENT.ROOT, { params }));
  },
  create(input: VendorPaymentInput) {
    return apiClient.post(VENDOR_PAYMENT.ROOT, input);
  },
  update(sno: number, input: VendorPaymentInput) {
    return apiClient.put(VENDOR_PAYMENT.BY_ID(sno), input);
  },
  remove(sno: number) {
    return apiClient.delete(VENDOR_PAYMENT.BY_ID(sno));
  },
};
