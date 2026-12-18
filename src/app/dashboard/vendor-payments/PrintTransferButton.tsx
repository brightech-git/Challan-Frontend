"use client";

import { useRef, useState } from "react";
import { IconButton } from "@chakra-ui/react";
import { LuPrinter } from "react-icons/lu";
import { vendorPaymentService } from "@/services/accountService";
import { challanFormatService } from "@/services/challanFormatService";
import { injectTemplateData } from "../generate-receipt/challanTemplate";
import { printReport } from "@/common/export/lib/printReport";
import { getErrorMessage, toast } from "@/lib/toast";

export async function printTransferLetter(uniqueKey: string) {
      const [format, payments] = await Promise.all([
        challanFormatService.getById("TRANSFERFORM"),
        vendorPaymentService.getAll({ uniqueKey }),
      ]);
      if (!format.content?.trim()) throw new Error("Save the TRANSFERFORM template in Challan Formats first.");
      if (!payments.length) throw new Error("No payments found for this unique key.");
      if (payments.some((row) => row.paymentStatus === "Cancelled")) throw new Error("This group contains cancelled payments and cannot be printed as a transfer letter.");
      const html = injectTemplateData(format.content, { payments }, { varName: "data" });
      await printReport(html, (doc) => {
        const letter = doc.getElementById("transfer-letter-printable");
        if (!letter || letter.hidden) throw new Error(doc.getElementById("error")?.textContent || "The transfer letter could not render.");
      });
}

export function PrintTransferButton({ uniqueKey }: { uniqueKey: string }) {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const print = async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      await printTransferLetter(uniqueKey);
    } catch (error) { toast.error("Could not print transfer letter", getErrorMessage(error)); }
    finally { lock.current = false; setBusy(false); }
  };
  return <IconButton size="xs" variant="ghost" colorPalette="brand" aria-label={`Print transfer letter ${uniqueKey}`}
    title="Print transfer letter" loading={busy} onClick={() => void print()}><LuPrinter /></IconButton>;
}
