import type { IconType } from "react-icons";
import { LuFolder } from "react-icons/lu";
import { navCategories, type NavItem } from "@/components/layout/nav-items";
import type { AccessAction, MenuId } from "@/lib/permissions";
import type { MenuModuleNode, ModuleRecord } from "@/types";

export type AppPage = NavItem & { menuId: MenuId; actions: AccessAction[] };
/** hidden: switched off in Menu Master. */
export type MenuPage = AppPage & { hidden: boolean };

export interface MenuGroup {
  /** The sub-module's name; null for pages directly under the module. */
  label: string | null;
  items: MenuPage[];
}

export interface MenuSection {
  key: string;
  label: string;
  icon: IconType;
  groups: MenuGroup[];
}

/** The backend compares names this way too. */
export const nameKey = (name: string) => name.trim().toLowerCase();

const isAppPage = (item: NavItem): item is AppPage => !!item.menuId && !!item.actions;

/** The sections built into the app, used for pages not placed in Menu Master. */
export const appSections = Object.values(navCategories).map(({ label, icon, items }) => ({
  label,
  icon,
  pages: items.filter(isAppPage),
}));

/** Every page that can be placed in the menu, by name. */
export const appPages = new Map(
  appSections.flatMap(({ pages }) => pages.map((page) => [nameKey(page.label), page] as const))
);

/**
 * Arranges the app's pages by the saved modules. Pages that aren't placed stay
 * in their built-in section, so no page is lost while the menu is incomplete
 * (or when `all` is undefined because the server has no menu).
 */
export function buildMenuSections(
  all: MenuModuleNode[] = [],
  active: MenuModuleNode[] = []
): MenuSection[] {
  const activeModules = new Set(active.map(({ id }) => id));
  const activeContents = new Set(
    active.flatMap((module) =>
      [module, ...module.subModules].flatMap(({ contents }) => contents.map(({ id }) => id))
    )
  );
  const placed = new Set<MenuId>();
  // Menu Master always stays visible, or nobody could switch it back on.
  const toPage = (page: AppPage, isActive: boolean): MenuPage => {
    placed.add(page.menuId);
    return { ...page, hidden: !isActive && page.menuId !== "MENU_MASTER" };
  };
  const toPages = (contents: MenuModuleNode["contents"]) =>
    contents.flatMap(({ id, name }) => {
      const page = appPages.get(nameKey(name));
      return page && !placed.has(page.menuId) ? [toPage(page, activeContents.has(id))] : [];
    });

  const sections: MenuSection[] = all.map((module) => ({
    key: nameKey(module.name),
    label: module.name,
    icon: appSections.find(({ label }) => nameKey(label) === nameKey(module.name))?.icon ?? LuFolder,
    groups: [
      { label: null, items: toPages(module.contents) },
      ...module.subModules.map((sub) => ({ label: sub.name, items: toPages(sub.contents) })),
    ],
  }));

  for (const { label, icon, pages } of appSections) {
    const key = nameKey(label);
    const placedIn = all.find(({ name }) => nameKey(name) === key);
    let section = sections.find((entry) => entry.key === key);
    if (!section) {
      section = { key, label, icon, groups: [{ label: null, items: [] }] };
      sections.push(section);
    }
    for (const page of pages.filter(({ menuId }) => !placed.has(menuId))) {
      let group = section.groups.find((entry) => nameKey(entry.label ?? "") === nameKey(page.group ?? ""));
      if (!group) {
        group = { label: page.group ?? null, items: [] };
        section.groups.push(group);
      }
      group.items.push(toPage(page, !placedIn || activeModules.has(placedIn.id)));
    }
  }

  // Company Details belongs in Administration even for menus saved before the move.
  const companyDetails = sections.flatMap(({ groups }) => groups.flatMap(({ items }) => items))
    .find(({ menuId }) => menuId === "COMPANY_DETAILS");
  const administration = sections.find(({ key }) => key === nameKey(navCategories.administration.label));
  if (companyDetails && administration) {
    for (const section of sections) {
      for (const group of section.groups) {
        group.items = group.items.filter(({ menuId }) => menuId !== "COMPANY_DETAILS");
      }
    }
    let group = administration.groups.find(({ label }) => label === null);
    if (!group) {
      group = { label: null, items: [] };
      administration.groups.unshift(group);
    }
    group.items.unshift(companyDetails);
  }

  // Keep previously saved menus consistent with the transaction navigation.
  const vendorPayments = sections.flatMap(({ groups }) => groups.flatMap(({ items }) => items))
    .find(({ menuId }) => menuId === "VENDOR_PAYMENTS");
  const transactions = sections.find(({ key }) => key === nameKey(navCategories.transactions.label));
  if (vendorPayments && transactions) {
    for (const section of sections) {
      for (const group of section.groups) {
        group.items = group.items.filter(({ menuId }) => menuId !== "VENDOR_PAYMENTS");
      }
    }
    let group = transactions.groups.find(({ label }) => label === null);
    if (!group) {
      group = { label: null, items: [] };
      transactions.groups.unshift(group);
    }
    group.items.unshift(vendorPayments);
  }

  return filterSections(sections, () => true);
}

/** Every page with the module and sub-module it is in, in menu order. */
export const listPages = (sections: MenuSection[]) =>
  sections.flatMap(({ key, label, groups }) =>
    groups.flatMap((group) =>
      group.items.map((page) => ({ page, moduleKey: key, module: label, subModule: group.label }))
    )
  );

/** Keeps the matching pages, and only the groups and sections that still have one. */
export function filterSections(
  sections: MenuSection[],
  keep: (page: MenuPage) => boolean
): MenuSection[] {
  return sections
    .map((section) => ({
      ...section,
      groups: section.groups
        .map((group) => ({ ...group, items: group.items.filter(keep) }))
        .filter(({ items }) => items.length > 0),
    }))
    .filter(({ groups }) => groups.length > 0);
}

export const nextOrder = (siblings: { displayOrder: number | null }[]) =>
  Math.max(0, ...siblings.map(({ displayOrder }) => displayOrder ?? 0)) + 1;

/** The names of a built-in section's sub-sections. */
export const subSectionsOf = (pages: AppPage[]) => [
  ...new Set(pages.flatMap(({ group }) => (group ? [group] : []))),
];

/**
 * What Menu Master is still missing compared with the built-in sidebar. A new
 * sub-module also takes over its pages that sit directly in the module; pages
 * anywhere else stay where they were put.
 */
export function planSidebarLoad(modules: ModuleRecord[]) {
  const placed = new Set(
    modules.flatMap((module) =>
      [module, ...module.subModules].flatMap(({ contents }) => contents.map(({ name }) => nameKey(name)))
    )
  );

  return appSections.flatMap(({ label, pages }) => {
    const saved = modules.find(({ name }) => nameKey(name) === nameKey(label));
    const groups = [null, ...subSectionsOf(pages)].flatMap((name) => {
      const inGroup = pages.filter((page) => nameKey(page.group ?? "") === nameKey(name ?? ""));
      const subModule = saved?.subModules.find((sub) => name && nameKey(sub.name) === nameKey(name));
      const added = inGroup.filter((page) => !placed.has(nameKey(page.label)));
      const moved =
        name && !subModule
          ? (saved?.contents ?? []).filter((content) =>
              inGroup.some((page) => nameKey(page.label) === nameKey(content.name))
            )
          : [];
      return added.length || moved.length ? [{ name, subModule, added, moved }] : [];
    });
    return groups.length ? [{ label, module: saved, groups }] : [];
  });
}
