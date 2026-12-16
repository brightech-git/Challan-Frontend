"use client";

import { useState } from "react";
import { Badge, Box, Checkbox, Stack, Text } from "@chakra-ui/react";
import { useAddContents, useDeleteMenuRecord, useMenuAccess, useSaveMenuRecord } from "@/hooks";
import { appPages, appSections, nameKey, nextOrder, subSectionsOf } from "@/lib/menu-sections";
import type { MenuRecord, MenuTarget, ModuleRecord } from "@/types";
import { FormHeader, OrderAndStatus, PanelLabel, PanelSelect, RecordTable, SaveButton, Split } from "./panels";

interface TabProps {
  modules: ModuleRecord[];
}

interface Draft {
  /** The record being edited; missing for a new one. */
  record?: MenuRecord;
  name: string;
  order: string;
  active: boolean;
}

const emptyDraft: Draft = { name: "", order: "", active: true };

/** The entry form's state, and saving and deleting for one level of the menu. */
function useRecordForm(kind: MenuTarget["kind"]) {
  const allowed = useMenuAccess("MENU_MASTER");
  const save = useSaveMenuRecord();
  const remove = useDeleteMenuRecord();
  const [draft, setDraft] = useState(emptyDraft);
  const { record } = draft;
  const reset = () => setDraft(emptyDraft);

  return {
    allowed,
    draft,
    record,
    reset,
    change: (change: Partial<Draft>) => setDraft((current) => ({ ...current, ...change })),
    isValid: !!draft.name && (!record || /^\d{1,4}$/.test(draft.order)),
    saving: save.isPending,
    /** `siblings` decide where a new record goes. */
    submit: (target: MenuTarget, siblings: MenuRecord[]) =>
      save.mutate(
        {
          target,
          id: record?.id,
          input: {
            name: draft.name,
            displayOrder: record ? Number(draft.order) : nextOrder(siblings),
            active: draft.active,
          },
        },
        { onSuccess: reset }
      ),
    edit: (next: MenuRecord) =>
      setDraft({
        record: next,
        name: next.name,
        order: String(next.displayOrder ?? 0),
        active: next.active,
      }),
    deleteRecord: allowed.del
      ? async ({ id }: MenuRecord) => {
          await remove.mutateAsync({ kind, id });
          if (record?.id === id) reset();
        }
      : undefined,
  };
}

const pagesOf = (moduleName?: string) =>
  appSections.find(({ label }) => nameKey(label) === nameKey(moduleName ?? ""))?.pages;

/** Sidebar names not used yet, plus the one on the record being edited. */
function nameOptions(sidebarNames: string[], used: MenuRecord[], current?: string) {
  const taken = new Set(used.map(({ name }) => nameKey(name)));
  const free = sidebarNames.filter((name) => !taken.has(nameKey(name)));
  return [...(current ? [current] : []), ...free].map((name) => ({ label: name, value: name }));
}

const toOptions = (records: MenuRecord[]) => records.map(({ id, name }) => ({ label: name, value: String(id) }));

export function ModuleTab({ modules }: TabProps) {
  const form = useRecordForm("module");
  const { allowed, draft, record } = form;
  const options = nameOptions(appSections.map(({ label }) => label), modules, record?.name);

  return (
    <Split
      form={(allowed.add || record) && (
        <>
          <FormHeader title="Module" editing={!!record} onReset={form.reset} />
          <PanelSelect
            label="Select Module"
            value={draft.name}
            placeholder="Choose from Sidebar"
            options={options}
            onChange={(name) => form.change({ name })}
          />
          {!options.length && <Text fontSize="xs" color="fg.muted">Every sidebar section is already a module.</Text>}
          {record && <OrderAndStatus order={draft.order} active={draft.active} onChange={form.change} />}
          <SaveButton
            label="Module"
            colorPalette="blue"
            editing={!!record}
            disabled={!form.isValid}
            loading={form.saving}
            onClick={() => form.submit({ kind: "module" }, modules)}
          />
        </>
      )}
    >
      <RecordTable
        title="All Modules"
        nameHeader="Module Name"
        parentHeaders={[]}
        colorPalette="blue"
        rows={modules.map((entry) => ({ record: entry, parents: [] }))}
        deleteNote="A module can only be deleted when nothing is inside it."
        onEdit={allowed.edit ? form.edit : undefined}
        onDelete={form.deleteRecord}
      />
    </Split>
  );
}

export function SubModuleTab({ modules }: TabProps) {
  const form = useRecordForm("subModule");
  const { allowed, draft, record } = form;
  const [moduleId, setModuleId] = useState("");
  const selected = modules.find(({ id }) => String(id) === moduleId);
  const options = nameOptions(
    subSectionsOf(pagesOf(selected?.name) ?? []),
    selected?.subModules ?? [],
    record?.name
  );

  return (
    <Split
      form={(allowed.add || record) && (
        <>
          <FormHeader title="Sub Module" editing={!!record} onReset={form.reset} />
          <PanelSelect
            label="Module"
            value={moduleId}
            placeholder="Select Module"
            options={toOptions(modules)}
            onChange={(id) => {
              setModuleId(id);
              form.reset();
            }}
          />
          {selected && (
            <PanelSelect
              label="Sub Module"
              value={draft.name}
              placeholder="Choose from Sidebar"
              options={options}
              onChange={(name) => form.change({ name })}
            />
          )}
          {selected && !options.length && (
            <Text fontSize="xs" color="fg.muted">The sidebar has no more sub-sections for {selected.name}.</Text>
          )}
          {record && <OrderAndStatus order={draft.order} active={draft.active} onChange={form.change} />}
          <SaveButton
            label="Sub Module"
            colorPalette="green"
            editing={!!record}
            disabled={!selected || !form.isValid}
            loading={form.saving}
            onClick={() => selected && form.submit({ kind: "subModule", moduleId: selected.id }, selected.subModules)}
          />
        </>
      )}
    >
      <RecordTable
        title={selected ? `Sub Modules in ${selected.name}` : "All Sub Modules"}
        nameHeader="Sub Module"
        parentHeaders={["Module"]}
        colorPalette="green"
        rows={(selected ? [selected] : modules).flatMap((entry) =>
          entry.subModules.map((sub) => ({ record: sub, parents: [entry.name] }))
        )}
        deleteNote="A sub-module can only be deleted when nothing is inside it."
        onEdit={
          allowed.edit
            ? (sub) => {
                const parent = modules.find(({ subModules }) => subModules.some(({ id }) => id === sub.id));
                setModuleId(String(parent?.id ?? ""));
                form.edit(sub);
              }
            : undefined
        }
        onDelete={form.deleteRecord}
      />
    </Split>
  );
}

export function ContentTab({ modules }: TabProps) {
  const form = useRecordForm("content");
  const { allowed, draft, record } = form;
  const addContents = useAddContents();
  const [moduleId, setModuleId] = useState("");
  const [subModuleId, setSubModuleId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const selected = modules.find(({ id }) => String(id) === moduleId);
  const selectedSub = selected?.subModules.find(({ id }) => String(id) === subModuleId);
  const parent = selectedSub ?? selected;

  const contents = modules.flatMap((entry) =>
    [null, ...entry.subModules].flatMap((sub) =>
      (sub ?? entry).contents.map((content) => ({
        record: content,
        module: entry,
        subModule: sub,
        parents: sub ? [entry.name, sub.name] : [entry.name],
      }))
    )
  );
  type Content = (typeof contents)[number];
  const isInSelected = ({ module: entry, subModule }: Content) =>
    entry.id === selected?.id && subModule?.id === selectedSub?.id;

  // The sidebar's pages for this module, or only the sub-section's when the sub-module is one.
  const sectionPages = pagesOf(selected?.name) ?? [...appPages.values()];
  const subSectionPages = sectionPages.filter(
    ({ group }) => !!selectedSub && nameKey(group ?? "") === nameKey(selectedSub.name)
  );
  const items = (subSectionPages.length ? subSectionPages : sectionPages)
    .map(({ label }) => ({
      name: label,
      current: contents.find((content) => nameKey(content.record.name) === nameKey(label)),
    }))
    .filter(({ current }) => !current || !isInSelected(current))
    // Moving a page deletes its old record.
    .filter(({ current }) => !current || allowed.del);
  const allPicked = items.length > 0 && items.every(({ name }) => picked.includes(name));

  const selectParent = (nextModuleId: string, nextSubModuleId: string) => {
    setModuleId(nextModuleId);
    setSubModuleId(nextSubModuleId);
    setPicked([]);
  };

  const submit = () => {
    if (record) {
      // Updating ignores the target's parent.
      form.submit({ kind: "content", moduleId: 0 }, []);
    } else if (selected && parent) {
      addContents.mutate(
        {
          target: selectedSub
            ? { kind: "content", subModuleId: selectedSub.id }
            : { kind: "content", moduleId: selected.id },
          contents: items
            .filter(({ name }) => picked.includes(name))
            .map(({ name, current }) => ({ name, from: current?.record })),
          firstOrder: nextOrder(parent.contents),
        },
        { onSuccess: () => setPicked([]) }
      );
    }
  };

  return (
    <Split
      form={(allowed.add || record) && (
        <>
          <FormHeader title="Content" editing={!!record} onReset={form.reset} />
          {record ? (
            <>
              <Box>
                <PanelLabel>Content</PanelLabel>
                <Text fontSize="sm" fontWeight="semibold">{record.name}</Text>
              </Box>
              <OrderAndStatus order={draft.order} active={draft.active} onChange={form.change} />
            </>
          ) : (
            <>
              <PanelSelect
                label="Module"
                value={moduleId}
                placeholder="Select Module"
                options={toOptions(modules)}
                onChange={(id) => selectParent(id, "")}
              />
              {selected && (
                <PanelSelect
                  label="Sub Module (optional)"
                  value={subModuleId}
                  placeholder="None"
                  options={toOptions(selected.subModules)}
                  onChange={(id) => selectParent(moduleId, id)}
                />
              )}
              {selected && (
                <Box>
                  <PanelLabel>
                    Select Items{" "}
                    {picked.length > 0 && <Badge colorPalette="purple" borderRadius="full">{picked.length}</Badge>}
                  </PanelLabel>
                  <Stack gap={2} borderWidth="1px" borderRadius="md" p={3} maxH="260px" overflowY="auto">
                    {items.length > 1 && (
                      <Checkbox.Root
                        size="sm"
                        checked={allPicked}
                        onCheckedChange={() => setPicked(allPicked ? [] : items.map(({ name }) => name))}
                      >
                        <Checkbox.HiddenInput />
                        <Checkbox.Control />
                        <Checkbox.Label fontWeight="semibold">Select all</Checkbox.Label>
                      </Checkbox.Root>
                    )}
                    {items.map(({ name, current }) => (
                      <Checkbox.Root
                        key={name}
                        size="sm"
                        checked={picked.includes(name)}
                        onCheckedChange={({ checked }) =>
                          setPicked((names) => (checked ? [...names, name] : names.filter((entry) => entry !== name)))
                        }
                      >
                        <Checkbox.HiddenInput aria-label={name} />
                        <Checkbox.Control />
                        <Checkbox.Label>
                          {name}
                          {current && (
                            <Text fontSize="11px" fontWeight="normal" color="fg.muted">
                              Moves from {current.parents.join(" › ")}
                            </Text>
                          )}
                        </Checkbox.Label>
                      </Checkbox.Root>
                    ))}
                    {!items.length && (
                      <Text fontSize="xs" color="fg.muted" textAlign="center" py={2}>
                        Every sidebar page for this is already added.
                      </Text>
                    )}
                  </Stack>
                </Box>
              )}
            </>
          )}
          <SaveButton
            label="Content"
            colorPalette="purple"
            editing={!!record}
            disabled={record ? !form.isValid : !picked.length}
            loading={form.saving || addContents.isPending}
            onClick={submit}
          />
        </>
      )}
    >
      <RecordTable
        title={parent ? `Contents in ${parent.name}` : "All Contents"}
        nameHeader="Content Name"
        parentHeaders={["Module", "Sub Module"]}
        colorPalette="purple"
        rows={contents
          .filter(
            (content) =>
              (!selected || content.module.id === selected.id) &&
              (!selectedSub || content.subModule?.id === selectedSub.id)
          )
          .map((content) => ({
            record: content.record,
            parents: content.parents,
            warning: appPages.has(nameKey(content.record.name))
              ? undefined
              : "No page in this app has this name, so it isn't shown in the sidebar.",
          }))}
        deleteNote="The page goes back to its usual sidebar section. Role permissions for it are kept."
        onEdit={allowed.edit ? form.edit : undefined}
        onDelete={form.deleteRecord}
      />
    </Split>
  );
}
