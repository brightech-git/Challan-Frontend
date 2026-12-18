export const ACCOUNT_ADDRESS_FIELDS = [
  ["companyAddress1", "Company Address 1", 150], ["companyAddress2", "Company Address 2", 150],
  ["companyArea", "Company Area", 100], ["companyCity", "Company City", 100],
  ["companyDistrict", "Company District", 100], ["companyState", "Company State", 100],
  ["companyPincode", "Company Pincode", 10], ["companyCountry", "Company Country", 100],
  ["bankAddress1", "Bank Address 1", 150], ["bankAddress2", "Bank Address 2", 150],
  ["bankArea", "Bank Area", 100], ["bankCity", "Bank City", 100],
  ["bankDistrict", "Bank District", 100], ["bankState", "Bank State", 100],
  ["bankPincode", "Bank Pincode", 10], ["bankCountry", "Bank Country", 100],
] as const;
export type AccountAddressKey = (typeof ACCOUNT_ADDRESS_FIELDS)[number][0];
export type CompanyAccountAddress = Partial<Record<AccountAddressKey, string | null>>;
