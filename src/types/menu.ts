/** Fields shared by dbo.MODULE, dbo.SUBMODULE and dbo.MODULE_CONTENT. */
export interface MenuRecord {
  id: number;
  name: string;
  displayOrder: number | null;
  active: boolean;
}

export type MenuRecordInput = Omit<MenuRecord, "id">;

export interface SubModuleRecord extends MenuRecord {
  contents: MenuRecord[];
}

export interface ModuleRecord extends MenuRecord {
  contents: MenuRecord[];
  subModules: SubModuleRecord[];
}

// Mirrors com.Brightech.Challan.Menu.MenuDtos (GET /menu)
interface MenuNode {
  id: number;
  name: string;
}

export interface MenuModuleNode extends MenuNode {
  contents: MenuNode[];
  subModules: (MenuNode & { contents: MenuNode[] })[];
}

/** Where a new record goes, or which kind an existing one is. */
export type MenuTarget =
  | { kind: "module" }
  | { kind: "subModule"; moduleId: number }
  | { kind: "content"; moduleId: number }
  | { kind: "content"; subModuleId: number };
