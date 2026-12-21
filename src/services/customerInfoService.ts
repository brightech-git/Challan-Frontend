import { apiClient, unwrap } from "@/lib/api/client";
import { CUSTOMER_INFO } from "@/lib/api/endpoints";

export interface CustomerInfoInput {
  customerName: string; surName: string; lastName: string; acctCode: string; billType: string;
  dtOfBirth: string | null; dtOfWedding: string | null;
  address1: string; address2: string; area: string; city: string; state: string; pinCode: string;
  mobileNo: string; phoneNo: string; emailId: string; privilegeId: string; stateCode: string;
  gstNumber: string | null; invoiceType: string; brefNo: string; cashId: number | null;
  costId: string | null; companyCode: string; costCode: string;
}
export interface CustomerInfoRow extends CustomerInfoInput {
  sno: number; uniqueKey: string; billStatus: string; cancelled?: boolean;
  cancelOper?: number; cancelDate?: string | null; cancelTime?: string | null;
  createdBy?: number; createdDate?: string | null; createdTime?: string | null;
}
export const customerInfoService = {
  list: (search?: string, uniqueKey?: string) => unwrap<CustomerInfoRow[]>(apiClient.get(CUSTOMER_INFO.ROOT, { params: { search: search?.trim() || undefined, uniqueKey: uniqueKey?.trim().toUpperCase() || undefined } })),
  getById: (sno: number) => unwrap<CustomerInfoRow>(apiClient.get(CUSTOMER_INFO.BY_ID(sno))),
  getByKey: (key: string) => unwrap<CustomerInfoRow>(apiClient.get(CUSTOMER_INFO.BY_KEY(key.trim().toUpperCase()))),
  update: (sno: number, input: CustomerInfoInput) => unwrap<CustomerInfoRow>(apiClient.put(CUSTOMER_INFO.BY_ID(sno), input)),
};
