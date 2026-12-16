export type AccountKind = "company" | "vendor";

/**
 * A bank account from CompanyAccountDetails or VendorAccountDetails. The two
 * backend tables differ only in companyId/companyName vs vendorId/vendorName;
 * accountDetailsService maps both to partyId/partyName.
 */
export interface AccountDetails {
  sno: number;
  partyId: number;
  partyName: string;
  accountNo: string;
  branchName: string;
  bankName: string;
  ifscNo: string;
  paymentMode: string;
  active: boolean;
}

/** partyId is assigned on save, see accountDetailsService.create. */
export type AccountDetailsInput = Omit<AccountDetails, "sno" | "partyId">;

export const PAYMENT_MODES = ["NEFT", "RTGS", "IMPS", "UPI", "Cheque", "Cash"];

export const PAYMENT_STATUSES = ["Pending", "Success", "Failed", "Cancelled"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

// Mirrors com.Brightech.Challan.VendorPaymentDetails.VendorPaymentDetails
export interface VendorPayment {
  sno: number;
  companyId: number;
  vendorId: number;
  amount: number;
  paymentDate: string;
  paymentMode: string;
  transactionRefNo: string | null;
  chequeNo: string | null;
  paymentStatus: PaymentStatus;
  invoiceNo: string | null;
  remarks: string | null;
}

// amount is sent as typed so no digits are lost to floating point.
export type VendorPaymentInput = Omit<VendorPayment, "sno" | "amount"> & { amount: string };

export interface VendorPaymentFilters {
  search?: string;
  companyId?: string;
  vendorId?: string;
  paymentStatus?: string;
  fromDate?: string;
  toDate?: string;
}
