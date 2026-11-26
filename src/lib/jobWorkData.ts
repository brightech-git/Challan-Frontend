import type { Company, TranWt } from "@/types";

export function jobWorkData(transaction: TranWt, states: { stateCode: string; stateName: string }[] = [], headerRight?: string) {
  const companyData = (company?: Company | null) => company ? {
    ...company,
    stateName: states.find((state) => Number(state.stateCode) === Number(company.stateId ?? company.stateCode))?.stateName ?? "",
  } : null;
  return { ...transaction, headerRight,
    fromCompanyDetails: companyData(transaction.fromCompanyDetails),
    toCompanyDetails: companyData(transaction.toCompanyDetails),
  };
}
