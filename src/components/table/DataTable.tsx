"use client";

import { Fragment, ReactNode, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Center,
  HStack,
  IconButton,
  Input,
  InputGroup,
  NativeSelect,
  Spinner,
  Table,
  Text,
} from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight, LuDownload, LuPencil, LuRotateCcw, LuSearch, LuTrash2 } from "react-icons/lu";
import { FitContent } from "./FitContent";
import { ColumnConfig } from "./types";
import { TableExport } from "./TableExport";

const MIN_COLUMN_WIDTH = 40;
/** Marks the pinned Actions column, which other columns scroll under. */
const ACTIONS_EDGE = "-1px 0 0 var(--chakra-colors-border), -6px 0 8px -6px rgba(17, 24, 38, 0.18)";

export interface DataTableProps<T> {
  rowBackground?: (row: T) => string | undefined;
  groupBy?: (row: T) => string;
  groupLabel?: (row: T) => ReactNode;
  groupActions?: (rows: T[]) => ReactNode;
  groupTotals?: (rows: T[]) => Record<string, ReactNode>;
  columns: ColumnConfig<T>[];
  data: T[] | undefined;
  rowKey: (row: T) => string | number;
  isLoading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  /** Controlled search input; omit to hide the search box. */
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  /** Max height of the scrollable body; header stays pinned. Default 520px. */
  maxHeight?: number | string;
  extraActions?: (row: T) => ReactNode;
  /** Rendered on the right of the search row (e.g. a "New X" button). Shows even without a search box. */
  headerActions?: ReactNode;
  /** Shown with the record count. Also adds the S.No column and paging. */
  title?: string;
  /** Adds a Fetch button that reloads the list. */
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

const PAGE_SIZES = [10, 25, 50, 100];

/**
 * Generic, column-config-driven data table.
 *
 * - Columns are as wide as their data; drag the handle on a header's right edge to change one.
 * - Scrollable body with a sticky header, so long lists don't push the page layout around.
 * - Optional search box, loading/empty/error states, and per-row edit/delete actions.
 *
 * Every module's list page (Company, Metal Master, Challan Format, TranWt, Users)
 * renders through this component so table behavior stays consistent app-wide.
 */
export function DataTable<T>({
  rowBackground,
  groupBy,
  groupLabel,
  groupActions,
  groupTotals,
  columns,
  data,
  rowKey,
  isLoading,
  error,
  emptyMessage = "No records found.",
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  onEdit,
  onDelete,
  maxHeight = 520,
  extraActions,
  headerActions,
  title,
  onRefresh,
  isRefreshing,
}: DataTableProps<T>) {
  // Only columns the user has dragged; the rest follow their data.
  const [widths, setWidths] = useState<Record<string, number>>({});
  const resizing = useRef<{ key: string; startX: number; startWidth: number } | null>(
    null
  );

  const hasActions = !!(onEdit || onDelete || extraActions);

  const startResize = (key: string) => (e: React.PointerEvent<HTMLElement>) => {
    e.preventDefault();
    const cell = e.currentTarget.parentElement;
    if (!cell) return;
    const { paddingLeft, paddingRight } = getComputedStyle(cell);
    const startWidth = cell.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
    resizing.current = { key, startX: e.clientX, startWidth };

    const onMove = (moveEvent: PointerEvent) => {
      if (!resizing.current) return;
      const { key: k, startX, startWidth: sw } = resizing.current;
      const next = Math.max(MIN_COLUMN_WIDTH, sw + (moveEvent.clientX - startX));
      setWidths((prev) => ({ ...prev, [k]: next }));
    };

    const onUp = () => {
      resizing.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const allRows = useMemo(() => data ?? [], [data]);
  const [requestedPage, setRequestedPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const pageCount = Math.max(1, Math.ceil(allRows.length / pageSize));
  // A search or a delete can leave fewer pages than the one being shown.
  const page = Math.min(requestedPage, pageCount);
  const firstRow = title && !groupBy ? (page - 1) * pageSize : 0;
  const rows = title && !groupBy ? allRows.slice(firstRow, firstRow + pageSize) : allRows;
  const grouped = useMemo(() => {
    const result = new Map<string, T[]>();
    if (groupBy) for (const row of allRows) {
      const key = groupBy(row);
      const entries = result.get(key) ?? [];
      entries.push(row); result.set(key, entries);
    }
    return result;
  }, [allRows, groupBy]);
  const columnCount = columns.length + (hasActions ? 1 : 0) + (title ? 1 : 0);
  const search = (value: string) => {
    setRequestedPage(1);
    onSearchChange?.(value);
  };

  return (
    <Box borderWidth="1px" borderRadius="xl" overflow="hidden" bg="bg.panel" boxShadow="card">
      {(title || onSearchChange || headerActions) && (
        <HStack
          justify="space-between"
          gap={title ? 2 : 3}
          p={3}
          borderBottomWidth="1px"
          flexWrap={title ? "wrap" : undefined}
        >
          {title && (
            <Text as="h2" fontSize="sm" fontWeight="semibold" textTransform="uppercase" me="auto">
              {title} ({allRows.length})
            </Text>
          )}
          {onSearchChange ? (
            <InputGroup
              flex={title ? { base: "1 1 100%", sm: "0 1 260px" } : 1}
              minW={0}
              maxW={title ? { sm: "260px" } : "320px"}
              startElement={<LuSearch />}
            >
              <Input
                value={searchValue ?? ""}
                onChange={(e) => search(e.target.value)}
                placeholder={searchPlaceholder}
                size="sm"
              />
            </InputGroup>
          ) : (
            !title && <Box />
          )}
          {onRefresh && (
            <Button size="sm" loading={isRefreshing} onClick={onRefresh}>
              <LuDownload /> Fetch
            </Button>
          )}
          {title && onSearchChange && (
            <Button size="sm" variant="outline" disabled={!searchValue && page === 1} onClick={() => search("")}>
              <LuRotateCcw /> Reset
            </Button>
          )}
          {headerActions}
          {title && <TableExport title={title} columns={columns} rows={allRows} pageRows={rows} disabled={isLoading || !!error || isRefreshing} />}
        </HStack>
      )}

      <Box overflowX="auto" overflowY="auto" maxHeight={maxHeight}>
        <Table.Root size="sm" css={{ "& th, & td": { px: 3 } }} style={{ tableLayout: "auto", minWidth: "100%", borderCollapse: "separate", borderSpacing: 0 }}>
          <Table.Header position="sticky" top={0} zIndex={1}>
            {/* The "line" variant's row recipe sets an opaque `bg: "bg"` on
                every Table.Row (header row included), which paints over
                Table.Header's background. Setting bg directly on this row
                overrides that. */}
            <Table.Row bg="tableHeaderBg">
              {title && (
                <Table.ColumnHeader width="1px" whiteSpace="nowrap" fontSize="12px" fontWeight="semibold">S.No</Table.ColumnHeader>
              )}
              {columns.map((col) => (
                <Table.ColumnHeader
                  key={col.key}
                  position="relative"
                  textAlign={col.align}
                  userSelect="none"
                  fontSize="12px"
                  fontWeight="semibold"
                >
                  <Box whiteSpace="nowrap">{col.header}</Box>
                  <Box
                    onPointerDown={startResize(col.key)}
                    position="absolute"
                    top={0}
                    right={0}
                    height="100%"
                    width="6px"
                    cursor="col-resize"
                    _hover={{ bg: "brand.300" }}
                  />
                </Table.ColumnHeader>
              ))}
              {hasActions && (
                <Table.ColumnHeader
                  position="sticky"
                  insetEnd={0}
                  bg="tableHeaderBg"
                  boxShadow={ACTIONS_EDGE}
                  width="1px"
                  whiteSpace="nowrap"
                  textAlign="right"
                  fontSize="12px"
                  fontWeight="semibold"
                >
                  Actions
                </Table.ColumnHeader>
              )}
            </Table.Row>
          </Table.Header>

          <Table.Body>
            {isLoading && (
              <Table.Row>
                <Table.Cell colSpan={columnCount}>
                  <Center py={10} position="sticky" insetStart={3} w="min(100%, calc(100vw - 48px))">
                    <Spinner size="md" />
                  </Center>
                </Table.Cell>
              </Table.Row>
            )}

            {!isLoading && error && (
              <Table.Row>
                <Table.Cell colSpan={columnCount}>
                  <Center py={10} position="sticky" insetStart={3} w="min(100%, calc(100vw - 48px))">
                    <Text color="fg.error">{error}</Text>
                  </Center>
                </Table.Cell>
              </Table.Row>
            )}

            {!isLoading && !error && rows.length === 0 && (
              <Table.Row>
                <Table.Cell colSpan={columnCount}>
                  <Center py={10} position="sticky" insetStart={3} w="min(100%, calc(100vw - 48px))">
                    <Text color="fg.muted">{emptyMessage}</Text>
                  </Center>
                </Table.Cell>
              </Table.Row>
            )}

            {!isLoading &&
              !error &&
              rows.map((row, index) => (
                <Fragment key={rowKey(row)}>
                {groupBy && (index === 0 || groupBy(rows[index - 1]) !== groupBy(row)) && (
                  <Table.Row bg="brand.subtle"><Table.Cell colSpan={columnCount} fontWeight="bold" color="brand.fg">
                    <HStack gap={3} width="fit-content" position="sticky" insetStart={3}>
                      <Text>{groupLabel ? groupLabel(row) : groupBy(row)}</Text>{groupActions?.(grouped.get(groupBy(row)) ?? [])}
                    </HStack>
                  </Table.Cell></Table.Row>
                )}
                <Table.Row
                  key={rowKey(row)}
                  bg={rowBackground?.(row)}
                  _hover={{ bg: rowBackground?.(row) ?? "brandTint" }}
                >
                  {title && <Table.Cell color="fg.muted">{firstRow + index + 1}</Table.Cell>}
                  {columns.map((col) => (
                    <Table.Cell
                      key={col.key}
                      textAlign={col.align}
                    >
                      <FitContent width={widths[col.key]}>
                        {col.render
                          ? col.render(row)
                          : String((row as Record<string, unknown>)[col.key] ?? "")}
                      </FitContent>
                    </Table.Cell>
                  ))}
                  {hasActions && (
                    <Table.Cell position="sticky" insetEnd={0} bg={rowBackground?.(row) ?? "bg.panel"} boxShadow={ACTIONS_EDGE} textAlign="right">
                      <HStack justify="flex-end" gap={1}>
                        {extraActions?.(row)}
                        {onEdit && (
                          <IconButton
                            aria-label="Edit"
                            size="xs"
                            variant="ghost"
                            onClick={() => onEdit(row)}
                          >
                            <LuPencil />
                          </IconButton>
                        )}
                        {/* {onDelete && (
                          <IconButton
                            aria-label="Delete"
                            size="xs"
                            variant="ghost"
                            colorPalette="red"
                            onClick={() => onDelete(row)}
                          >
                            <LuTrash2 />
                          </IconButton>
                        )} */}
                      </HStack>
                    </Table.Cell>
                  )}
                </Table.Row>
                {groupBy && (index === rows.length - 1 || groupBy(rows[index + 1]) !== groupBy(row)) && (
                  <Table.Row bg="bg.muted" fontWeight="bold" color="brand.fg">
                    {title && <Table.Cell />}
                    {columns.map((column, columnIndex) => <Table.Cell key={column.key} textAlign={column.align} whiteSpace="nowrap" py={1}>
                      {columnIndex === 0 ? "Total"
                        : groupTotals?.(grouped.get(groupBy(row)) ?? [])[column.key] ?? ""}
                    </Table.Cell>)}
                    {hasActions && <Table.Cell />}
                  </Table.Row>
                )}
                </Fragment>
              ))}
          </Table.Body>
        </Table.Root>
      </Box>

      {title && !groupBy && allRows.length > 0 && (
        <HStack justify="space-between" gap={3} px={3} py={2} borderTopWidth="1px" flexWrap="wrap" fontSize="xs">
          <HStack gap={2} color="fg.muted">
            <Text>Rows per page</Text>
            <NativeSelect.Root size="xs" width="72px">
              <NativeSelect.Field
                aria-label="Rows per page"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setRequestedPage(1);
                }}
              >
                {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
              </NativeSelect.Field>
              <NativeSelect.Indicator />
            </NativeSelect.Root>
            <Text>
              {firstRow + 1}–{firstRow + rows.length} of {allRows.length}
            </Text>
          </HStack>
          <HStack gap={1}>
            <IconButton
              aria-label="Previous page"
              size="xs"
              variant="outline"
              disabled={page === 1}
              onClick={() => setRequestedPage(page - 1)}
            >
              <LuChevronLeft />
            </IconButton>
            <Text px={2}>Page {page} of {pageCount}</Text>
            <IconButton
              aria-label="Next page"
              size="xs"
              variant="outline"
              disabled={page === pageCount}
              onClick={() => setRequestedPage(page + 1)}
            >
              <LuChevronRight />
            </IconButton>
          </HStack>
        </HStack>
      )}
    </Box>
  );
}
