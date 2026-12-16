import { apiClient, unwrap } from "@/lib/api/client";
import { MENU } from "@/lib/api/endpoints";
import type {
  MenuModuleNode,
  MenuRecord,
  MenuRecordInput,
  MenuTarget,
  ModuleRecord,
} from "@/types";

const createUrl = (target: MenuTarget) => {
  if (target.kind === "module") return MENU.MODULES;
  if (target.kind === "subModule") return MENU.SUB_MODULE(target.moduleId);
  return "moduleId" in target
    ? MENU.CONTENTS_OF_MODULE(target.moduleId)
    : MENU.CONTENT(target.subModuleId);
};

const recordUrl = { module: MENU.MODULE, subModule: MENU.SUB_MODULE, content: MENU.CONTENT };

const list = (url: string) => unwrap<MenuRecord[]>(apiClient.get(url));

export const menuService = {
  getTree(activeOnly: boolean) {
    return unwrap<MenuModuleNode[]>(apiClient.get(MENU.TREE, { params: { activeOnly } }));
  },
  /** The same tree with order and status, which GET /menu leaves out. */
  async getRecords(): Promise<ModuleRecord[]> {
    const modules = await list(MENU.MODULES);
    return Promise.all(
      modules.map(async (module) => {
        const [contents, subModules] = await Promise.all([
          list(MENU.CONTENTS_OF_MODULE(module.id)),
          list(MENU.SUB_MODULES_OF(module.id)),
        ]);
        return {
          ...module,
          contents,
          subModules: await Promise.all(
            subModules.map(async (sub) => ({
              ...sub,
              contents: await list(MENU.CONTENTS_OF_SUB_MODULE(sub.id)),
            }))
          ),
        };
      })
    );
  },
  create(target: MenuTarget, input: MenuRecordInput) {
    return unwrap<MenuRecord>(apiClient.post(createUrl(target), input));
  },
  update(kind: MenuTarget["kind"], id: number, input: MenuRecordInput) {
    return unwrap<MenuRecord>(apiClient.put(recordUrl[kind](id), input));
  },
  remove(kind: MenuTarget["kind"], id: number) {
    return apiClient.delete(recordUrl[kind](id));
  },
};
