"use client";

import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button, Checkbox, Dialog, Field, IconButton, Input, Portal, Stack, Text, Textarea } from "@chakra-ui/react";
import { LuSend } from "react-icons/lu";
import { z } from "zod";
import { mailService, type TransferLetterMail } from "@/services/mailService";
import { getErrorMessage, toast } from "@/lib/toast";

const mailSchema = z.object({
  toEmail: z.string().trim().refine(
    (value) => !value || value.split(",").every((address) => z.string().email().safeParse(address.trim()).success),
    "Enter valid email addresses separated by commas.",
  ),
  subject: z.string().trim().min(1, "Enter a subject.").max(250, "Subject can have at most 250 characters."),
  body: z.string().trim().min(1, "Enter the email body."),
});

export function SendTransferButton({ uniqueKey, companyName }: { uniqueKey: string; companyName?: string }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<TransferLetterMail>({ toEmail: "", subject: "", body: "" });
  const [validation, setValidation] = useState("");
  const [customRecipient, setCustomRecipient] = useState(false);
  const lock = useRef(false);
  const send = useMutation({ mutationFn: (input: TransferLetterMail) => mailService.sendTransferLetter(uniqueKey, input) });
  const submit = async () => {
    if (lock.current) return;
    if (customRecipient && !values.toEmail.trim()) { setValidation("Enter a recipient email."); return; }
    const parsed = mailSchema.safeParse({ ...values, toEmail: customRecipient ? values.toEmail : "" });
    if (!parsed.success) { setValidation(parsed.error.issues[0].message); return; }
    setValidation(""); lock.current = true;
    try {
      const result = await send.mutateAsync(parsed.data);
      toast.success("Transfer letter sent", result.toEmail);
      setOpen(false);
    } catch { /* Keep the entered email available for retry. */ }
    finally { lock.current = false; }
  };
  return <>
    <IconButton size="xs" variant="ghost" colorPalette="brand" aria-label={`Email transfer letter ${uniqueKey}`} title="Email transfer letter" onClick={() => {
      send.reset(); setValidation(""); setCustomRecipient(false);
      setValues({
        toEmail: "",
        subject: "Amount Transfer to NEFT / RTGS - reg.",
        body: `Dear Sir/Madam,\n\nPlease find attached the transfer letter for your processing.\n\nKindly process the NEFT / RTGS transfers to the beneficiaries listed in the attached letter, as per the cheque, account details and amounts provided.\n\nPlease confirm once the transfers have been completed.\n\nThank you.\n\nYours faithfully,\nAccounts Department${companyName?.trim() ? `\n${companyName.trim()}` : ""}`,
      });
      setOpen(true);
    }}><LuSend /></IconButton>
    <Dialog.Root open={open} size="md" placement="center" closeOnInteractOutside={false} onOpenChange={({ open }) => { if (!send.isPending) setOpen(open); }}>
      <Portal><Dialog.Backdrop /><Dialog.Positioner><Dialog.Content>
        <Dialog.Header><Dialog.Title>Email transfer letter — {uniqueKey}</Dialog.Title></Dialog.Header>
        <Dialog.Body><Stack gap={3}>
          {(["subject", "body", "toEmail"] as const).filter((name) => name !== "toEmail" || customRecipient).map((name) => <Field.Root key={name} required>
            <Field.Label>{name === "toEmail" ? "To email" : name === "subject" ? "Subject" : "Body"}<Field.RequiredIndicator /></Field.Label>
            {name === "body" ? <Textarea rows={7} value={values.body} disabled={send.isPending} onChange={(event) => { setValidation(""); setValues((current) => ({ ...current, body: event.target.value })); }} />
              : <Input autoFocus={name === "toEmail"} value={values[name]} maxLength={name === "subject" ? 250 : undefined} disabled={send.isPending} onChange={(event) => { setValidation(""); setValues((current) => ({ ...current, [name]: event.target.value })); }} />}
            {name === "toEmail" && <Field.HelperText>Separate multiple addresses with commas.</Field.HelperText>}
          </Field.Root>)}
          {(validation || send.error) && <Text role="alert" color="fg.error" fontSize="sm">{validation || getErrorMessage(send.error)}</Text>}
        </Stack></Dialog.Body>
        <Dialog.Footer flexWrap="wrap">
          <Checkbox.Root mr="auto" checked={customRecipient} disabled={send.isPending} onCheckedChange={({ checked }) => { setCustomRecipient(checked === true); setValidation(""); }}>
            <Checkbox.HiddenInput /><Checkbox.Control /><Checkbox.Label>Use another recipient</Checkbox.Label>
          </Checkbox.Root>
          <Button variant="outline" disabled={send.isPending} onClick={() => setOpen(false)}>Close</Button>
          <Button loading={send.isPending} disabled={(customRecipient && !values.toEmail.trim()) || !values.subject.trim() || !values.body.trim()} onClick={() => void submit()}><LuSend />Send</Button>
        </Dialog.Footer>
      </Dialog.Content></Dialog.Positioner></Portal>
    </Dialog.Root>
  </>;
}
