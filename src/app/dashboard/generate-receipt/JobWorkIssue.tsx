"use client";

import { useMemo, type RefObject } from "react";
import { Center, Spinner, Text } from "@chakra-ui/react";
import { useChallanFormat, useStateMasters } from "@/hooks";
import type { TranWt } from "@/types";
import { injectTemplateData } from "./challanTemplate";
import { jobWorkData } from "@/lib/jobWorkData";

interface JobWorkIssueProps {
  tranWt: TranWt;
  printRef: RefObject<HTMLIFrameElement | null>;
  headerRight?: string;
}

export default function JobWorkIssue({ tranWt, printRef, headerRight }: JobWorkIssueProps) {
  const { data: format, isLoading, isError } = useChallanFormat("JOBWORKFORM");
  const { data: states } = useStateMasters();
  const content = format?.content;
  const srcDoc = useMemo(() => {
    if (!content) return null;
    return injectTemplateData(content, jobWorkData(tranWt, states, headerRight), { varName: "tranWt" });
  }, [content, tranWt, headerRight, states]);

  if (isLoading) return <Center py={12} className="no-print"><Spinner size="lg" /></Center>;
  if (isError || !srcDoc) return <Text color="fg.error" className="no-print">
    Couldn&apos;t load the Job Work Issue template. Upload its HTML in Challan Formats with ID JOBWORKFORM.
  </Text>;
  return <iframe ref={printRef} title="Job Work Issue" srcDoc={srcDoc}
    style={{ width: "210mm", height: "calc(297mm + 40px)", border: "none", display: "block", margin: "0 auto", background: "#fff" }} />;
}
