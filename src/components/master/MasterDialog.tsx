"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Button, Center, CloseButton, Dialog, HStack, Kbd, Portal, Spinner, Text } from "@chakra-ui/react";
import { LuSave, LuX } from "react-icons/lu";
import { DynamicForm, type DynamicFormProps } from "@/components/form";
import { getCurrentPage } from "@/components/layout/nav-items";

export interface MasterDialogFrameProps {
  /** What one record is called, e.g. "User". */
  recordLabel: string;
  /** Name of the record being edited; leave out for a new record. */
  editingName?: string;
  /** Use 2 for long forms. Default 1. */
  columns?: 1 | 2;
  maxWidth?: string;
  onClose: () => void;
  /** F2: called after closing, to reload the list. */
  onOpenRecords?: () => void;
  /** F3: starts another new record. Leave out when the user may not add. */
  onNew?: () => void;
  isSubmitting?: boolean;
  saveDisabled?: boolean;
  /** Renders the form, which must use the given id so Save can submit it. */
  children: (formId: string) => ReactNode;
}

/** Compact master pop-up: title with shortcut keys, the form, then Close and Save. */
export function MasterDialogFrame({
  recordLabel,
  editingName,
  columns = 1,
  maxWidth,
  onClose,
  onOpenRecords,
  onNew,
  isSubmitting = false,
  saveDisabled = false,
  children,
}: MasterDialogFrameProps) {
  const Icon = getCurrentPage(usePathname())?.icon;
  const formId = useId();
  const editing = editingName !== undefined;
  const saveLabel = editing ? "Update" : "Save";

  const shortcuts = [
    {
      key: "F1",
      label: saveLabel,
      run: () => {
        if (!saveDisabled) (document.getElementById(formId) as HTMLFormElement | null)?.requestSubmit();
      },
    },
    ...(onOpenRecords ? [{ key: "F2", label: "Open", run: () => { onClose(); onOpenRecords(); } }] : []),
    ...(onNew ? [{ key: "F3", label: "New", run: onNew }] : []),
  ];

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const shortcut = shortcuts.find(({ key }) => key === event.key);
    if (!shortcut) return;
    // The browser uses these keys for help and find.
    event.preventDefault();
    if (!isSubmitting && !event.repeat) shortcut.run();
  };

  return (
    <Dialog.Root
      open
      placement="center"
      scrollBehavior="inside"
      // A stray click outside shouldn't lose what was typed.
      closeOnInteractOutside={false}
      onOpenChange={({ open }) => { if (!open && !isSubmitting) onClose(); }}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content maxW={maxWidth ?? (columns === 1 ? "480px" : "760px")} overflow="hidden" onKeyDown={handleKeyDown}>
            <Dialog.Header bg="sidebar.activeBg" px={4} py={2.5} pe={12} alignItems="center" justifyContent="space-between">
              <HStack gap={2} minW={0}>
                {Icon && <Icon size={16} aria-hidden="true" />}
                <Dialog.Title fontSize="sm" truncate>
                  {editing ? `Edit ${recordLabel}: ${editingName}` : `New ${recordLabel}`}
                </Dialog.Title>
              </HStack>
              <HStack display={{ base: "none", sm: "flex" }} gap={2.5} flexShrink={0} fontSize="11px" aria-hidden="true">
                {[...shortcuts, { key: "Esc", label: "Close" }].map(({ key, label }) => (
                  <HStack key={key} gap={1}>
                    <Kbd size="sm" variant="outline" fontSize="10px">{key}</Kbd>
                    {label}
                  </HStack>
                ))}
              </HStack>
            </Dialog.Header>
            <Dialog.Body px={4} py={4}>
              {children(formId)}
            </Dialog.Body>
            <Dialog.Footer bg="bg.subtle" px={4} py={2.5} justifyContent="space-between">
              <Text fontSize="xs" color="fg.muted" truncate>{recordLabel}</Text>
              <HStack gap={2}>
                <Button size="sm" variant="outline" disabled={isSubmitting} onClick={onClose}>
                  <LuX aria-hidden="true" /> Close
                </Button>
                <Button size="sm" type="submit" form={formId} loading={isSubmitting} disabled={saveDisabled}>
                  <LuSave aria-hidden="true" /> {saveLabel}
                </Button>
              </HStack>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild top={1.5} insetEnd={2}>
              <CloseButton size="sm" aria-label="Close dialog" disabled={isSubmitting} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

export interface MasterDialogProps
  extends Omit<MasterDialogFrameProps, "children" | "saveDisabled">,
    Pick<DynamicFormProps, "fields" | "defaultValues" | "onSubmit" | "formError"> {
  /** Set while the form's own options are loading. */
  formLoading?: boolean;
  labelWidth?: string;
}

/**
 * Entry form of a master page. Render it only while open, keyed by
 * useMasterDialog's version, so each opening starts fresh.
 */
export function MasterDialog({
  fields,
  defaultValues,
  onSubmit,
  formError,
  formLoading,
  labelWidth,
  ...frame
}: MasterDialogProps) {
  return (
    <MasterDialogFrame {...frame} saveDisabled={formLoading}>
      {(formId) =>
        formLoading ? (
          <Center py={6}><Spinner /></Center>
        ) : (
          <DynamicForm
            id={formId}
            layout="horizontal"
            columns={frame.columns ?? 1}
            hideActions
            labelWidth={labelWidth}
            fields={fields}
            defaultValues={defaultValues}
            onSubmit={onSubmit}
            isSubmitting={frame.isSubmitting}
            formError={formError}
          />
        )
      }
    </MasterDialogFrame>
  );
}
