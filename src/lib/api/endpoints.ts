/**
 * Endpoint map for the Challan Spring Boot backend.
 *
 * Source of truth: the real controllers in Challan-Backend
 * (server.servlet.context-path=/api/v1, so these are all relative to that
 * base — the axios client's baseURL already includes /api/v1).
 *
 *   UserMasterController     -> /users
 *   CompanyController        -> /company
 *   ChallanFormatController  -> /challanformat
 *   MetalMastController      -> /metalmast
 *   TranWtController         -> /tranwt
 *
 * There is no JWT/session/OTP/MPIN layer on this backend — POST/PUT calls
 * are authorized by a plain `userId` request header (see
 * Config/UserIdInterceptor.java), which the axios client attaches
 * automatically from the persisted auth state.
 */

export const USERS = {
  CREATE: "/users",
  GET_ALL: "/users",
  GET_ACTIVE: "/users/active",
  GET_BY_ID: (id: number | string) => `/users/${id}`,
  LOGIN: "/users/login",
  UPDATE: (id: number | string) => `/users/${id}`,
  DELETE: (id: number | string) => `/users/${id}`,
} as const;

export const COMPANY = {
  CREATE: "/company",
  GET_ALL: "/company",
  GET_ACTIVE: "/company/active",
  GET_BY_ID: (id: string) => `/company/${id}`,
  UPDATE: (id: string) => `/company/${id}`,
  DELETE: (id: string) => `/company/${id}`,
} as const;

export const STATE_MASTER = {
  GET_ALL: "/statemaster",
} as const;

export const CHALLAN_FORMAT = {
  CREATE: "/challanformat",
  GET_ALL: "/challanformat",
  GET_BY_ID: (id: string) => `/challanformat/${id}`,
  UPDATE: (id: string) => `/challanformat/${id}`,
  DELETE: (id: string) => `/challanformat/${id}`,
} as const;

export const METAL_MAST = {
  CREATE: "/metalmast",
  GET_ALL: "/metalmast",
  GET_BY_ID: (id: string) => `/metalmast/${id}`,
  UPDATE: (id: string) => `/metalmast/${id}`,
} as const;

export const HEADER1 = {
  GET_ALL: "/header1",
  CREATE: "/header1",
  DELETE: (sno: number) => `/header1/${sno}`,
} as const;

export const HEADER2 = {
  GET_ALL: "/header2",
  CREATE: "/header2",
  DELETE: (sno: number) => `/header2/${sno}`,
} as const;

export const TRAN_WT = {
  CREATE: "/tranwt",
  GET_ALL: "/tranwt",
  GET_BY_ID: (id: number | string) => `/tranwt/${id}`,
  PRINT_BY_ID: (id: number | string) => `/tranwt/print/${id}`,
  UPDATE: (id: number | string) => `/tranwt/${id}`,
  DELETE: (id: number | string) => `/tranwt/${id}`,
} as const;

export const LOGISTICS_SHEET = {
  ROOT: "/logisticsheet",
  BY_ID: (id: number) => `/logisticsheet/${id}`,
  ACTIVATE: "/logisticsheet/activate",
  CLEAR: "/logisticsheet/clear",
} as const;

export const ROLE_MASTER = {
  ROOT: "/rolemaster",
  BY_ID: (roleId: number) => `/rolemaster/${roleId}`,
} as const;

export const ROLE_TRAN = {
  ROOT: "/role-tran",
  BULK_INSERT: "/role-tran/insert",
  BY_ROLE: (roleId: number) => `/role-tran/role/${roleId}`,
  BY_ID: (roleId: number, menuId: string) =>
    `/role-tran/${roleId}/${encodeURIComponent(menuId)}`,
} as const;

export const USER_ROLE = {
  ROOT: "/userrole",
  BY_USER: (userId: number) => `/userrole/${userId}`,
} as const;

export const MENU = {
  TREE: "/menu",
  MODULES: "/module",
  MODULE: (id: number) => `/module/${id}`,
  SUB_MODULE: (id: number) => `/submodule/${id}`,
  SUB_MODULES_OF: (moduleId: number) => `/submodule/module/${moduleId}`,
  /** POST takes the sub-module's id here; every other method takes the content's. */
  CONTENT: (id: number) => `/content/${id}`,
  CONTENTS_OF_MODULE: (moduleId: number) => `/content/module/${moduleId}`,
  CONTENTS_OF_SUB_MODULE: (subModuleId: number) => `/content/submodule/${subModuleId}`,
} as const;

export const ACCOUNT_DETAILS = {
  ROOT: (kind: "company" | "vendor") => `/${kind}accountdetails`,
  BY_ID: (kind: "company" | "vendor", sno: number) => `/${kind}accountdetails/${sno}`,
} as const;

export const VENDOR_PAYMENT = {
  ROOT: "/vendorpaymentdetails",
  BULK: "/vendorpaymentdetails/bulk",
  CANCEL: (sno: number) => `/vendorpaymentdetails/${sno}/cancel`,
  CANCEL_GROUP: (uniqueKey: string) => `/vendorpaymentdetails/cancel/${encodeURIComponent(uniqueKey)}`,
  BY_ID: (sno: number) => `/vendorpaymentdetails/${sno}`,
} as const;

export const COST_CENTRE = { ROOT: "/costcentre", BY_ID: (id: string) => `/costcentre/${encodeURIComponent(id)}` } as const;
export const PETTY_CASH = { ROOT: "/expensesTran", BULK: "/expensesTran/bulk", BY_ID: (sno: number) => `/expensesTran/${sno}`, BY_ROW: (billNo: string, rowSign: string) => `/expensesTran/${encodeURIComponent(billNo)}/${encodeURIComponent(rowSign)}`, CANCEL: (uniqueKey: string) => `/expensesTran/cancel/${encodeURIComponent(uniqueKey)}` } as const;
export const COMPANY_DETAILS = { ROOT: "/company-details", BY_ID: (id: string) => `/company-details/${encodeURIComponent(id)}` } as const;
export const EXPENSE_TYPE = { ROOT: "/expenseType", BY_ID: (id: number) => `/expenseType/${id}` } as const;
export const CUSTOMER_INFO = { ROOT: "/customerinfo", BY_ID: (sno: number) => `/customerinfo/${sno}`, BY_KEY: (key: string) => `/customerinfo/by-key/${encodeURIComponent(key)}` } as const;

export const REPORTS = {
  TRANSFER_LETTER: "/reports/transfer-letter",
} as const;

export const MAIL = {
  SEND_TRANSFER_LETTER: (uniqueKey: string) => `/mail/transfer-letter/${encodeURIComponent(uniqueKey)}/send`,
} as const;
