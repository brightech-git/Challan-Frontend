import { apiClient, unwrap } from "@/lib/api/client";
import { MAIL } from "@/lib/api/endpoints";

export interface TransferLetterMail {
  toEmail: string;
  subject: string;
  body: string;
}

export const mailService = {
  sendTransferLetter: (uniqueKey: string, input: TransferLetterMail) =>
    unwrap<{ sno: number; status: string; toEmail: string }>(apiClient.post(
      MAIL.SEND_TRANSFER_LETTER(uniqueKey.trim()),
      { toEmail: input.toEmail.trim(), subject: input.subject.trim(), body: input.body.trim() },
    )),
};
