"use client";
import { useRef, useState } from "react";
import { Button, Dialog, Field, Portal, Text, Textarea } from "@chakra-ui/react";
import { useCancelVendorPayment } from "@/hooks";
import { LuBan } from "react-icons/lu";

export function CancelPaymentButton({ target }: { target: { sno: number } | { uniqueKey: string } }) {
  const [open, setOpen] = useState(false);
  const [remarks, setRemarks] = useState("");
  const lock = useRef(false);
  const cancel = useCancelVendorPayment();
  const group = "uniqueKey" in target;
  const confirm = async () => {
    if (lock.current || !remarks.trim() || remarks.trim().length > 250) return;
    lock.current = true;
    try { await cancel.mutateAsync({ ...target, remarks }); setOpen(false); } catch { /* Keep remarks for retry. */ }
    finally { lock.current = false; }
  };
  return <>
    <Button size="xs" minW="28px" px={1} variant="ghost" colorPalette="red"
      aria-label={group ? "Cancel group" : "Cancel payment"} title={group ? "Cancel group" : "Cancel payment"}
      onClick={() => { cancel.reset(); setRemarks(""); setOpen(true); }}><LuBan /></Button>
    <Dialog.Root open={open} size="sm" placement="center" closeOnInteractOutside={false} onOpenChange={({ open }) => { if (!cancel.isPending) setOpen(open); }}>
      <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content>
        <Dialog.Header><Dialog.Title>{group ? `Cancel group ${target.uniqueKey}?` : `Cancel payment #${target.sno}?`}</Dialog.Title></Dialog.Header>
        <Dialog.Body>
          <Text fontSize="sm" mb={3}>{group ? "This cancels every remaining payment in this unique-key group, including payments outside the current filters." : "This marks the payment as Cancelled and records your user ID and cancellation time."}</Text>
          <Field.Root required><Field.Label>Cancellation remarks<Field.RequiredIndicator /></Field.Label>
            <Textarea autoFocus maxLength={250} value={remarks} disabled={cancel.isPending} onChange={(event) => setRemarks(event.target.value)} />
          </Field.Root>
          {cancel.error && <Text role="alert" color="fg.error" mt={2}>{cancel.error.message}</Text>}
        </Dialog.Body>
        <Dialog.Footer><Button variant="outline" disabled={cancel.isPending} onClick={() => setOpen(false)}>Close</Button>
          <Button colorPalette="red" disabled={!remarks.trim()} loading={cancel.isPending} onClick={() => void confirm()}>Confirm cancellation</Button></Dialog.Footer>
      </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>
  </>;
}
