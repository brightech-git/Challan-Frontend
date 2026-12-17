"use client";

import { useState, type ReactNode } from "react";
import { Badge, Checkbox, HStack, Stack, Text } from "@chakra-ui/react";
import { AddNewButton } from "@/components/master";
import {
  useAddContents,
  useDeleteMenuRecord,
  useMenuAccess,
  useMenuRecords,
  useSaveMenuRecord,
} from "@/hooks";
import { appPages, appSections, nameKey, nextOrder, subSectionsOf } from "@/lib/menu-sections";
import type { MenuRecord, MenuTarget, ModuleRecord } from "@/types";
import { FormSelect, OrderAndStatus, RecordDialog, RecordTable, rowLabelStyle } from "./panels";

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

/**
 * The pop-up's state, and saving and deleting for one level of the menu.
 * `onNew` clears whatever else the tab keeps for a new record.
 */
function useRecordForm(kind: MenuTarget["kind"], onNew?: () => void) {
  const allowed = useMenuAccess("MENU_MASTER");
  const { refetch } = useMenuRecords();
  const save = useSaveMenuRecord();
  const remove = useDeleteMenuRecord();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const { record } = draft;

  const close = () => setOpen(false);
  const create = () => {
    onNew?.();
    setDraft(emptyDraft);
    setOpen(true);
  };

  return {
    draft,
    record,
    open,
    create,
    close,
    canAdd: allowed.add,
    change: (change: Partial<Draft>) => setDraft((current) => ({ ...current, ...change })),
    isValid: !!draft.name && (!record || /^\d{1,4}$/.test(draft.order)),
    /** For RecordDialog. */
    dialogProps: {
      editingName: record?.name,
      onClose: close,
      onOpenRecords: () => void refetch(),
      onNew: allowed.add ? create : undefined,
      isSubmitting: save.isPending,
    },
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
        { onSuccess: close }
      ),
    edit: allowed.edit
      ? (next: MenuRecord) => {
          setDraft({
            record: next,
            name: next.name,
            order: String(next.displayOrder ?? 0),
            active: next.active,
          });
          setOpen(true);
        }
      : undefined,
    deleteRecord: allowed.del ? ({ id }: MenuRecord) => remove.mutateAsync({ kind, id }) : undefined,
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

function FixedValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <HStack gap={1.5} align="start">
      <Text {...rowLabelStyle}>{label}</Text>
      <Text fontSize="sm" fontWeight="semibold" pt={1.5}>{children}</Text>
    </HStack>
  );
}

export function ModuleTab({ modules }: TabProps) {
  const form = useRecordForm("module");
  const { draft, record } = form;
  const options = nameOptions(appSections.map(({ label }) => label), modules, record?.name);

  return (
    <>
      {form.canAdd && <AddNewButton onClick={form.create} />}
      <RecordTable
        title="Module List"
        nameHeader="Module Name"
        parentHeaders={[]}
        rows={modules.map((entry) => ({ record: entry, parents: [] }))}
        deleteNote="A module can only be deleted when nothing is inside it."
        onEdit={form.edit}
        onDelete={form.deleteRecord}
      />
      {form.open && (
        <RecordDialog
          recordLabel="Module"
          {...form.dialogProps}
          canSave={form.isValid}
          onSave={() => form.submit({ kind: "module" }, modules)}
        >
          <FormSelect
            label="Module"
            required
            value={draft.name}
            placeholder="Choose from sidebar"
            options={options}
            helperText={options.length ? undefined : "Every sidebar section is already a module."}
            onChange={(name) => form.change({ name })}
          />
          {record && <OrderAndStatus order={draft.order} active={draft.active} onChange={form.change} />}
        </RecordDialog>
      )}
    </>
  );
}

export function SubModuleTab({ modules }: TabProps) {
  const [moduleId, setModuleId] = useState("");
  const form = useRecordForm("subModule", () => setModuleId(""));
  const { draft, record } = form;
  // A sub-module can't be moved to another module.
  const selected = record
    ? modules.find(({ subModules }) => subModules.some(({ id }) => id === record.id))
    : modules.find(({ id }) => String(id) === moduleId);
  const options = nameOptions(
    subSectionsOf(pagesOf(selected?.name) ?? []),
    selected?.subModules ?? [],
    record?.name
  );

  return (
    <>
      {form.canAdd && <AddNewButton onClick={form.create} />}
      <RecordTable
        title="Sub Module List"
        nameHeader="Sub Module"
        parentHeaders={["Module"]}
        rows={modules.flatMap((entry) => entry.subModules.map((sub) => ({ record: sub, parents: [entry.name] })))}
        deleteNote="A sub-module can only be deleted when nothing is inside it."
        onEdit={form.edit}
        onDelete={form.deleteRecord}
      />
      {form.open && (
        <RecordDialog
          recordLabel="Sub Module"
          {...form.dialogProps}
          canSave={!!selected && form.isValid}
          onSave={() => selected && form.submit({ kind: "subModule", moduleId: selected.id }, selected.subModules)}
        >
          {record ? (
            <FixedValue label="Module">{selected?.name}</FixedValue>
          ) : (
            <FormSelect
              label="Module"
              required
              value={moduleId}
              placeholder="Select module"
              options={toOptions(modules)}
              onChange={(id) => {
                setModuleId(id);
                form.change({ name: "" });
              }}
            />
          )}
          {selected && (
            <FormSelect
              label="Sub Module"
              required
              value={draft.name}
              placeholder="Choose from sidebar"
              options={options}
              helperText={options.length ? undefined : `The sidebar has no more sub-sections for ${selected.name}.`}
              onChange={(name) => form.change({ name })}
            />
          )}
          {record && <OrderAndStatus order={draft.order} active={draft.active} onChange={form.change} />}
        </RecordDialog>
      )}
    </>
  );
}

export function ContentTab({ modules }: TabProps) {
  const addContents = useAddContents();
  const [moduleId, setModuleId] = useState("");
  const [subModuleId, setSubModuleId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const selectParent = (nextModuleId: string, nextSubModuleId: string) => {
    setModuleId(nextModuleId);
    setSubModuleId(nextSubModuleId);
    setPicked([]);
  };

  const form = useRecordForm("content", () => selectParent("", ""));
  const { draft, record } = form;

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
    .filter(({ current }) => !current || !!form.deleteRecord);
  const allPicked = items.length > 0 && items.every(({ name }) => picked.includes(name));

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
        { onSuccess: form.close }
      );
    }
  };

  return (
    <>
      {form.canAdd && <AddNewButton onClick={form.create} />}
      <RecordTable
        title="Content List"
        nameHeader="Content Name"
        parentHeaders={["Module", "Sub Module"]}
        rows={contents.map((content) => ({
          record: content.record,
          parents: content.parents,
          warning: appPages.has(nameKey(content.record.name))
            ? undefined
            : "No page in this app has this name, so it isn't shown in the sidebar.",
        }))}
        deleteNote="The page goes back to its usual sidebar section. Role permissions for it are kept."
        onEdit={form.edit}
        onDelete={form.deleteRecord}
      />
      {form.open && (
        <RecordDialog
          recordLabel="Content"
          {...form.dialogProps}
          isSubmitting={form.dialogProps.isSubmitting || addContents.isPending}
          canSave={record ? form.isValid : picked.length > 0}
          onSave={submit}
        >
          {record ? (
            <>
              <FixedValue label="Content">{record.name}</FixedValue>
              <OrderAndStatus order={draft.order} active={draft.active} onChange={form.change} />
            </>
          ) : (
            <>
              <FormSelect
                label="Module"
                required
                value={moduleId}
                placeholder="Select module"
                options={toOptions(modules)}
                onChange={(id) => selectParent(id, "")}
              />
              {selected && (
                <FormSelect
                  label="Sub Module"
                  value={subModuleId}
                  placeholder="None"
                  options={toOptions(selected.subModules)}
                  onChange={(id) => selectParent(moduleId, id)}
                />
              )}
              {selected && (
                <HStack gap={1.5} align="start">
                  <Text {...rowLabelStyle}>
                    Pages{" "}
                    {picked.length > 0 && <Badge colorPalette="blue" borderRadius="full">{picked.length}</Badge>}
                  </Text>
                  <Stack flex={1} minW={0} gap={2} borderWidth="1px" borderRadius="md" p={3} maxH="260px" overflowY="auto">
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
                </HStack>
              )}
            </>
          )}
        </RecordDialog>
      )}
    </>
  );
}
