"use client";

import { AccountDetailsMaster } from "@/components/accounts/AccountDetailsMaster";
import { useCompanies } from "@/hooks";

export default function CompanyAccountsPage() {
  const companies = useCompanies();
  const names = [...new Set(companies.data?.map((company) => company.companyName))];
  return <AccountDetailsMaster kind="company" nameSuggestions={names} />;
}
