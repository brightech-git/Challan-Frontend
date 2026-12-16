"use client";

import type { ReactNode } from "react";
import { Badge, Box, Center, Grid, HStack, Spinner, Text } from "@chakra-ui/react";
import { DynamicForm, type FieldConfig, type FormValues } from "@/components/form";

export interface MasterLayoutProps {
  /** Form heading, e.g. "Role Master". */
  title: string;
  fields: FieldConfig[];
  defaultValues?: object | null;
  /** From useMasterForm: changes whenever the form should start fresh. */
  version: number;
  /** Name of the record being edited; leave out for a new record. */
  editingName?: string;
  /** Hides the form when the user may not add and isn't editing. */
  canAdd: boolean;
  onSubmit: (values: FormValues) => void | Promise<void>;
  onExit: () => void;
  isSubmitting: boolean;
  formError?: string | null;
  /** Set while the form's own options are loading. */
  formLoading?: boolean;
  /** The list beside the form. */
  children: ReactNode;
}

/** Entry form beside the list; the form moves above it on narrow screens. */
export function MasterLayout({
  title,
  fields,
  defaultValues,
  version,
  editingName,
  canAdd,
  onSubmit,
  onExit,
  isSubmitting,
  formError,
  formLoading,
  children,
}: MasterLayoutProps) {
  const editing = editingName !== undefined;
  if (!canAdd && !editing) return <>{children}</>;

  return (
    <Grid templateColumns={{ base: "minmax(0, 1fr)", xl: "330px minmax(0, 1fr)" }} gap={3} alignItems="start">
      <Box as="section" aria-label={title} borderWidth="1px" borderRadius="xl" bg="bg.panel" boxShadow="card" p={4}>
        <HStack justify="space-between" gap={2} mb={3} flexWrap="wrap">
          <Text as="h2" fontSize="sm" fontWeight="semibold" textTransform="uppercase">{title}</Text>
          {editing && <Badge colorPalette="blue" maxW="full" truncate>Editing {editingName}</Badge>}
        </HStack>
        {formLoading ? (
          <Center py={10}><Spinner /></Center>
        ) : (
          <DynamicForm
            key={version}
            layout="horizontal"
            columns={1}
            fields={fields}
            defaultValues={defaultValues}
            onSubmit={onSubmit}
            onCancel={onExit}
            cancelLabel="Exit"
            submitLabel={editing ? "Update" : "Save"}
            isSubmitting={isSubmitting}
            formError={formError}
          />
        )}
      </Box>
      <Box minW={0}>{children}</Box>
    </Grid>
  );
}
