"use client";

import { useMemo, useState } from "react";
import { Field, HStack, Input, Text } from "@chakra-ui/react";
import { DataTable } from "@/components/table";
import type { ColumnConfig } from "@/components/table/types";
import { useTranWtsByDateRange } from "@/hooks";
import type { TranWt } from "@/types";
import { REPORT_COLUMNS, dateStr } from "@/lib/reportColumns";

export default function ReportPage() {
  const todayStr = dateStr();
  const [fromDate, setFromDate] = useState(() => dateStr());
  const [toDate, setToDate] = useState(() => dateStr());
  const { data, isLoading, error } = useTranWtsByDateRange(fromDate, toDate);

  const tableColumns: ColumnConfig<TranWt>[] = useMemo(
    () =>
      REPORT_COLUMNS.map((col) => ({
        key: col.key,
        header: col.label,
        align: col.align,
        render: (row: TranWt) =>
          col.key === "total" ? (
            <Text fontWeight="semibold" color="brand.fg">
              {col.getValue(row) || "—"}
            </Text>
          ) : (
            col.getValue(row) || "—"
          ),
      })),
    []
  );

  return (
    <>
      <HStack
        justify="space-between"
        align="flex-end"
        wrap="wrap"
        gap={4}
        p={3}
        mb={4}
        borderWidth="1px"
        borderRadius="xl"
        bg="bg.panel"
        boxShadow="card"
        className="no-print"
      >
        <HStack gap={3} wrap="nowrap" align="flex-end">
          {/* Field.Root's recipe defaults to width: 100%, which makes it
              claim a whole flex line on its own — pin an explicit width
              (not just maxW) so From/To sit side by side instead of
              stacking. */}
          <Field.Root width="150px" flexShrink={0}>
            <Field.Label fontSize="xs" color="fg.muted">
              From
            </Field.Label>
            <Input
              type="date"
              size="sm"
              bg="bg.panel"
              max={todayStr}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value > todayStr ? todayStr : e.target.value)}
            />
          </Field.Root>
          <Field.Root width="150px" flexShrink={0}>
            <Field.Label fontSize="xs" color="fg.muted">
              To
            </Field.Label>
            <Input
              type="date"
              size="sm"
              bg="bg.panel"
              max={todayStr}
              value={toDate}
              onChange={(e) => setToDate(e.target.value > todayStr ? todayStr : e.target.value)}
            />
          </Field.Root>
        </HStack>

      </HStack>
      <div className="no-print">
        <DataTable<TranWt>
          title="Transaction Report"
          columns={tableColumns}
          data={data}
          rowKey={(row) => row.id}
          isLoading={isLoading}
          error={error instanceof Error ? error.message : null}
        />
      </div>

    </>
  );
}
