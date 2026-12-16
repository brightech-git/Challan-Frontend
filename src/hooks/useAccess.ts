"use client";

import { findPermission, type AccessAction, type MenuId } from "@/lib/permissions";
import { useAuth } from "./useAuth";

/**
 * What the signed-in user may do, from their login response: everything when
 * adminAccess is "Y", otherwise only what `paths` grants. Role changes apply
 * the next time the user signs in. This only controls what the screens offer;
 * the backend doesn't check roles.
 */
export function useAccess() {
  const { user } = useAuth();

  const can = (menuId: MenuId, action: AccessAction): boolean => {
    if (user?.adminAccess === "Y") return true;
    const row = findPermission(user?.paths, menuId);
    return row?.view === "Y" && row[action] === "Y";
  };

  return { can, roleName: user?.roleName ?? null };
}

/** What the signed-in user may do on one page, e.g. `const allowed = useMenuAccess("USER_MASTER")`. */
export function useMenuAccess(menuId: MenuId): Record<AccessAction, boolean> {
  const { can } = useAccess();
  return {
    view: can(menuId, "view"),
    add: can(menuId, "add"),
    edit: can(menuId, "edit"),
    del: can(menuId, "del"),
    excel: can(menuId, "excel"),
    print: can(menuId, "print"),
  };
}
