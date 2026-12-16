"use client";

import { useState } from "react";
import { Button, Dialog, IconButton, Portal, Text } from "@chakra-ui/react";
import { LuTrash2 } from "react-icons/lu";

/** Row delete button that asks first. A failed delete keeps the dialog open. */
export function ConfirmDelete({
  title,
  description,
  onConfirm,
}: {
  title: string;
  description: string;
  onConfirm: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const confirm = async () => {
    setDeleting(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // The mutation hook already showed the error.
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog.Root
      role="alertdialog"
      size="sm"
      open={open}
      onOpenChange={(details) => { if (!deleting) setOpen(details.open); }}
    >
      <Dialog.Trigger asChild>
        <IconButton aria-label="Delete" title="Delete" size="xs" variant="ghost" colorPalette="red">
          <LuTrash2 />
        </IconButton>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header><Dialog.Title>{title}</Dialog.Title></Dialog.Header>
            <Dialog.Body>
              <Text fontSize="sm" color="fg.muted">{description}</Text>
            </Dialog.Body>
            <Dialog.Footer>
              <Button variant="outline" disabled={deleting} autoFocus onClick={() => setOpen(false)}>Cancel</Button>
              <Button colorPalette="red" loading={deleting} onClick={() => { void confirm(); }}>Delete</Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
