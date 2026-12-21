import { apiClient, unwrap } from "@/lib/api/client";
import { COMPANY_DETAILS } from "@/lib/api/endpoints";
export type CompanyDetailsRow = Record<string, unknown> & { companyId: string; companyName: string; logoUrl?: string | null; active: boolean };
export const companyDetailsService = {
  list: () => unwrap<CompanyDetailsRow[]>(apiClient.get(COMPANY_DETAILS.ROOT)),
  save: (id: string | undefined, input: Record<string, unknown>, logo?: File, removeLogo = false) => {
    let body: FormData | Record<string, unknown> = input;
    if (logo) { body = new FormData(); body.append("company", JSON.stringify(input)); body.append("logo", logo); }
    const config = { params: id ? { removeLogo } : undefined, headers: logo ? { "Content-Type": undefined } : undefined };
    return unwrap<CompanyDetailsRow>(id ? apiClient.put(COMPANY_DETAILS.BY_ID(id), body, config) : apiClient.post(COMPANY_DETAILS.ROOT, body, config));
  },
  remove: (id: string) => unwrap<void>(apiClient.delete(COMPANY_DETAILS.BY_ID(id))),
};
