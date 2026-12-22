import type { IconType } from "react-icons";
import type { AccessAction, MenuId } from "@/lib/permissions";
import {
  LuBanknote,
  LuBuilding2,
  LuChartNoAxesColumn,
  LuClipboardList,
  LuFileCog,
  LuFileText,
  LuFiles,
  LuFolders,
  LuGem,
  LuLandmark,
  LuLayoutDashboard,
  LuListTree,
  LuPalette,
  LuPrinter,
  LuReceipt,
  LuShield,
  LuShieldCheck,
  LuTags,
  LuTruck,
  LuUserCog,
  LuUsers,
  LuWallet,
} from "react-icons/lu";

export interface NavItem {
  /** Menu Master links its pages by this name: renaming one unlinks it there. */
  label: string;
  href: string;
  /** Sub-section of the sidebar section; offered as a sub-module in Menu Master. */
  group?: string;
  icon: IconType;
  /** Permission key; a page without one is open to every user. */
  menuId?: MenuId;
  /** Permissions that mean something on this page. */
  actions?: AccessAction[];
  /** One line shown under the page title. */
  description: string;
}

export interface NavCategory {
  label: string;
  icon: IconType;
  items: NavItem[];
}

export const dashboardLink: NavItem = {
  label: "Dashboard",
  href: "/dashboard",
  icon: LuLayoutDashboard,
  description: "An overview of your records.",
};
export const themeSetupLink: NavItem = {
  label: "Theme Setup",
  href: "/dashboard/theme-setup",
  icon: LuPalette,
  description:
    "Choose your colours and light or dark appearance. Changes are saved in this browser.",
};

export const navCategories: Record<string, NavCategory> = {
  administration: {
    label: "Administration",
    icon: LuUserCog,
    items: [
      {
        label: "Company Details",
        href: "/dashboard/company-details",
        menuId: "COMPANY_DETAILS",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuBuilding2,
        description:
          "Manage company details, addresses, tax information and logos.",
      },
      {
        label: "User Master",
        href: "/dashboard/users",
        menuId: "USER_MASTER",
        actions: ["view", "add", "edit", "excel", "print"],
        icon: LuUsers,
        description: "Manage who can sign in.",
      },
      {
        label: "Role Master",
        href: "/dashboard/roles",
        group: "Role Based",
        menuId: "ROLE_MASTER",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuShield,
        description: "Create the roles that users can be given.",
      },
      {
        label: "Role Permissions",
        href: "/dashboard/role-permissions",
        group: "Role Based",
        menuId: "ROLE_PERMISSIONS",
        actions: ["view", "edit"],
        icon: LuShieldCheck,
        description:
          "Choose what each role can open and do. Changes apply at the next sign-in.",
      },
      {
        label: "User Roles",
        href: "/dashboard/user-roles",
        group: "Role Based",
        menuId: "USER_ROLES",
        actions: ["view", "edit", "excel", "print"],
        icon: LuUserCog,
        description:
          "Give each user a role. Changes apply at their next sign-in.",
      },
      {
        label: "Menu Master",
        href: "/dashboard/menu",
        group: "Role Based",
        menuId: "MENU_MASTER",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuListTree,
        description:
          "Arrange pages into modules and sub-modules, for the sidebar and Role Permissions.",
      },
    ],
  },
  masters: {
    label: "Masters",
    icon: LuFolders,
    items: [
      {
        label: "Customer Info",
        href: "/dashboard/customer-info",
        menuId: "CUSTOMER_INFO",
        actions: ["view", "edit", "excel", "print"],
        icon: LuUsers,
        description: "Manage customers linked to Petty Cash transactions.",
      },
      {
        label: "Cost Center",
        href: "/dashboard/cost-center",
        menuId: "COST_CENTER",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuBuilding2,
        description:
          "Manage cost centers and their address and connection details.",
      },
      {
        label: "Expense Types",
        href: "/dashboard/expense-types",
        menuId: "EXPENSE_TYPES",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuTags,
        description: "Manage expense types for the signed-in user.",
      },
      {
        label: "Company Master",
        href: "/dashboard/company",
        menuId: "COMPANY_MASTER",
        actions: ["view", "add", "edit", "excel", "print"],
        icon: LuBuilding2,
        description: "Manage the companies used on challans and receipts.",
      },
      {
        label: "Metal Master",
        href: "/dashboard/metal-master",
        menuId: "METAL_MASTER",
        actions: ["view", "add", "edit", "excel", "print"],
        icon: LuGem,
        description: "Manage the metals available in transactions.",
      },
      {
        label: "Challan Formats",
        href: "/dashboard/challan-format",
        menuId: "CHALLAN_FORMATS",
        actions: ["view", "add", "edit", "excel", "print"],
        icon: LuFileCog,
        description: "Edit and preview the document templates.",
      },
      {
        label: "Copy Labels",
        href: "/dashboard/copy-labels",
        menuId: "COPY_LABELS",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuTags,
        description:
          "Set the copy labels printed on challans. Saved in this browser.",
      },
      {
        label: "Company Account Details",
        href: "/dashboard/company-accounts",
        group: "Account Masters",
        menuId: "COMPANY_ACCOUNTS",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuLandmark,
        description: "Bank accounts that payments are made from.",
      },
      {
        label: "Vendor Account Details",
        href: "/dashboard/vendor-accounts",
        group: "Account Masters",
        menuId: "VENDOR_ACCOUNTS",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuWallet,
        description: "Bank accounts that vendors are paid into.",
      },
    ],
  },
  transactions: {
    label: "Transactions",
    icon: LuClipboardList,
    items: [
      {
        label: "Vendor Payment Details",
        href: "/dashboard/vendor-payments",
        menuId: "VENDOR_PAYMENTS",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuBanknote,
        description: "Record payments made to vendors.",
      },
      {
        label: "Petty Cash Expenses",
        href: "/dashboard/petty-cash-expenses",
        menuId: "PETTY_CASH_EXPENSES",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuWallet,
        description: "Record multiple cash expenses against an expense type.",
      },
      {
        label: "Transaction Entries",
        href: "/dashboard/tranwt",
        menuId: "TRANSACTION_ENTRIES",
        actions: ["view", "add", "edit", "del", "excel", "print"],
        icon: LuReceipt,
        description: "Create and edit transaction entries.",
      },
    ],
  },
  forms: {
    label: "Forms",
    icon: LuFiles,
    items: [
      {
        label: "Receipt Generation",
        href: "/dashboard/generate-receipt",
        menuId: "RECEIPT_GENERATION",
        actions: ["view", "edit", "print"],
        icon: LuPrinter,
        description:
          "Delivery Challan, Authorization Letter, Company Form and Job Work Issue.",
      },
    ],
  },
  logistics: {
    label: "Logistics",
    icon: LuTruck,
    items: [
      {
        label: "Create Logistics Sheet",
        href: "/dashboard/logistics",
        menuId: "LOGISTICS_CREATE",
        actions: ["view", "add"],
        icon: LuTruck,
        description: "Load challans and save them as one sheet.",
      },
      {
        label: "Saved Logistics Sheets",
        href: "/dashboard/logistics-sheets",
        menuId: "LOGISTICS_SAVED",
        actions: ["view", "edit", "excel", "print"],
        icon: LuFileText,
        description: "View, export and manage saved sheets.",
      },
    ],
  },
  reports: {
    label: "Reports",
    icon: LuChartNoAxesColumn,
    items: [
      {
        label: "Transactions Reports",
        href: "/dashboard/report",
        menuId: "TRANSACTION_REPORT",
        actions: ["view", "excel", "print"],
        icon: LuFileText,
        description: "Filter transactions by date, then print or export them.",
      },
      {
        label: "Vendor Transaction Report",
        href: "/dashboard/vendor-transaction-report",
        menuId: "VENDOR_TRANSACTION_REPORT",
        actions: ["view", "excel", "print"],
        icon: LuBanknote,
        description:
          "Review vendor payments and linked company and vendor bank accounts.",
      },
    ],
  },
};

const pages: NavItem[] = [
  dashboardLink,
  themeSetupLink,
  ...Object.values(navCategories).flatMap(({ items }) => items),
];

export function isNavItemActive(pathname: string, href: string) {
  return pathname.replace(/\/+$/, "") === href;
}

/** The current page's nav entry. */
export function getCurrentPage(pathname: string): NavItem | undefined {
  return pages.find((item) => isNavItemActive(pathname, item.href));
}
