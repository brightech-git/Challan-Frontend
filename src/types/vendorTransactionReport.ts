export interface VendorTransactionFilters {
  companyId?: string;
  vendorId?: string;
  chequeNo?: string;
  paymentStatus?: string;
  fromDate?: string;
  toDate?: string;
}

export interface VendorTransactionRow {
  paymentSno: number;
  companyId: string;
  vendorId: string;
  amount: number;
  paymentDate: string | null;
  paymentMode: string | null;
  transactionRefNo: string | null;
  chequeNo: string | null;
  paymentStatus: string | null;
  invoiceNo: string | null;
  remarks: string | null;
  uniqueKey: string | null;
  cancelDate: string | null;
  cancelOper: number | null;
  cancelTime: string | null;
  cancelRemarks: string | null;
  billStatus: string | null;
  vendorAccountSno: number | null;
  vendorName: string | null;
  vendorAccountNo: string | null;
  vendorBankName: string | null;
  vendorBranchName: string | null;
  vendorIfscNo: string | null;
  companyAccountSno: number | null;
  companyName: string | null;
  companyAccountNo: string | null;
  companyBankName: string | null;
  companyBranchName: string | null;
  companyIfscNo: string | null;
}
