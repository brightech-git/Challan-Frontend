"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildMenuSections, nextOrder, planSidebarLoad } from "@/lib/menu-sections";
import { getErrorMessage, toast } from "@/lib/toast";
import { menuService } from "@/services";
import type { MenuRecord, MenuRecordInput, MenuTarget, ModuleRecord } from "@/types";

/** The app's pages arranged as in Menu Master, or as built in until that loads. */
export function useMenuSections() {
  const { data } = useQuery({
    queryKey: ["menu", "tree"],
    queryFn: async () => {
      const [all, active] = await Promise.all([menuService.getTree(false), menuService.getTree(true)]);
      return { all, active };
    },
    retry: false,
  });
  return useMemo(() => buildMenuSections(data?.all, data?.active), [data]);
}

export function useMenuRecords() {
  return useQuery({ queryKey: ["menu", "records"], queryFn: () => menuService.getRecords() });
}

export function useSaveMenuRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ target, id, input }: { target: MenuTarget; id?: number; input: MenuRecordInput }) =>
      id == null ? menuService.create(target, input) : menuService.update(target.kind, id, input),
    onSuccess: (_, { id, input }) => {
      toast.success(id == null ? "Added to the menu" : "Menu updated", input.name);
      return queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
    onError: (error) => {
      toast.error("Couldn't save the menu", getErrorMessage(error));
    },
  });
}

export function useDeleteMenuRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id }: { kind: MenuTarget["kind"]; id: number }) => menuService.remove(kind, id),
    onSuccess: () => {
      toast.success("Removed from the menu");
      return queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
    onError: (error) => {
      toast.error("Couldn't delete", getErrorMessage(error));
    },
  });
}

type ContentTarget = Extract<MenuTarget, { kind: "content" }>;

interface AddContentsInput {
  target: ContentTarget;
  /** `from` is the page's current record, if it is moving here. */
  contents: { name: string; from?: MenuRecord }[];
  firstOrder: number;
}

async function addContents({ target, contents, firstOrder }: AddContentsInput) {
  for (const [index, { name, from }] of contents.entries()) {
    await menuService.create(target, { name, displayOrder: firstOrder + index, active: from?.active ?? true });
    // The backend can't change a content's parent, so moving is add, then delete.
    if (from) await menuService.remove("content", from.id);
  }
}

/** Puts pages in a module or sub-module. */
export function useAddContents() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addContents,
    onSuccess: (_, { contents }) => {
      toast.success("Menu updated", contents.map(({ name }) => name).join(", "));
    },
    onError: (error) => {
      toast.error("Couldn't save all contents", getErrorMessage(error));
    },
    // Also on failure: some may have been saved.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["menu"] }),
  });
}

/** Saves the built-in sidebar sections, sub-sections and pages that are missing. */
export function useLoadSidebar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (modules: ModuleRecord[]) => {
      let moduleOrder = nextOrder(modules);
      for (const { label, module: saved, groups } of planSidebarLoad(modules)) {
        const { id: moduleId } =
          saved ??
          (await menuService.create({ kind: "module" }, { name: label, displayOrder: moduleOrder++, active: true }));
        let subModuleOrder = nextOrder(saved?.subModules ?? []);
        for (const { name, subModule, added, moved } of groups) {
          const contents = [
            ...moved.map((from) => ({ name: from.name, from })),
            ...added.map((page) => ({ name: page.label })),
          ];
          if (name == null) {
            await addContents({
              target: { kind: "content", moduleId },
              contents,
              firstOrder: nextOrder(saved?.contents ?? []),
            });
            continue;
          }
          const { id: subModuleId } =
            subModule ??
            (await menuService.create(
              { kind: "subModule", moduleId },
              { name, displayOrder: subModuleOrder++, active: true }
            ));
          await addContents({
            target: { kind: "content", subModuleId },
            contents,
            firstOrder: nextOrder(subModule?.contents ?? []),
          });
        }
      }
    },
    onSuccess: () => {
      toast.success("Sidebar loaded into the menu");
    },
    onError: (error) => {
      toast.error("Couldn't load the whole sidebar", getErrorMessage(error));
    },
    // Also on failure: some may have been added.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["menu"] }),
  });
}
