"use client";

import { useState, type ReactNode } from "react";
import { Badge, Box, Checkbox, HStack, IconButton } from "@chakra-ui/react";
import { LuChevronDown, LuChevronRight } from "react-icons/lu";
import type { MenuPage, MenuSection } from "@/lib/menu-sections";
import type { MenuId } from "@/lib/permissions";

interface SelectionProps {
  selected: ReadonlySet<MenuId>;
  disabled: boolean;
  onToggle: (pages: MenuPage[], on: boolean) => void;
}

/** One checkbox for one or more pages; a dash when only some are selected. */
function PageCheckbox({
  pages,
  label,
  bold,
  children,
  selected,
  disabled,
  onToggle,
}: SelectionProps & { pages: MenuPage[]; label: string; bold?: boolean; children?: ReactNode }) {
  const count = pages.filter(({ menuId }) => selected.has(menuId)).length;
  const all = count === pages.length;
  return (
    <HStack flex={1} minW={0} justify="space-between" gap={2}>
      <Checkbox.Root
        size="sm"
        disabled={disabled}
        checked={all ? true : count ? "indeterminate" : false}
        onCheckedChange={() => onToggle(pages, !all)}
      >
        <Checkbox.HiddenInput />
        <Checkbox.Control />
        <Checkbox.Label fontWeight={bold ? "semibold" : "normal"}>{label}</Checkbox.Label>
      </Checkbox.Root>
      {children}
      {pages.length > 1 && count > 0 && (
        <Badge size="xs" colorPalette="blue" borderRadius="full">{count}/{pages.length}</Badge>
      )}
    </HStack>
  );
}

function Branch({
  pages,
  label,
  indent,
  children,
  ...selection
}: SelectionProps & { pages: MenuPage[]; label: string; indent: number; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <HStack gap={1} ps={indent} pe={2} py={1}>
        <IconButton
          aria-label={`${open ? "Collapse" : "Expand"} ${label}`}
          aria-expanded={open}
          size="2xs"
          variant="ghost"
          onClick={() => setOpen(!open)}
        >
          {open ? <LuChevronDown /> : <LuChevronRight />}
        </IconButton>
        <PageCheckbox pages={pages} label={label} bold {...selection} />
      </HStack>
      {open && children}
    </>
  );
}

/** Module, sub-module and page checkboxes. Pages in `added` already have permissions. */
export function PermissionTree({
  sections,
  added,
  ...selection
}: SelectionProps & { sections: MenuSection[]; added: ReadonlySet<MenuId> }) {
  const renderPages = (pages: MenuPage[], indent: number) =>
    pages.map((page) => (
      <Box
        key={page.menuId}
        ps={indent}
        pe={2}
        py={1}
        bg={selection.selected.has(page.menuId) ? "brandTint" : undefined}
      >
        <PageCheckbox pages={[page]} label={page.label} {...selection}>
          {added.has(page.menuId) && <Badge size="xs" colorPalette="green">Added</Badge>}
        </PageCheckbox>
      </Box>
    ));

  return (
    <>
      <Box borderWidth="1px" borderRadius="md" px={3} py={2} mb={2}>
        <PageCheckbox
          pages={sections.flatMap(({ groups }) => groups.flatMap(({ items }) => items))}
          label="Select All"
          bold
          {...selection}
        />
      </Box>
      {sections.map(({ key, label, groups }) => (
        <Box key={key} borderWidth="1px" borderRadius="md" mb={2} py={0.5} overflow="hidden">
          <Branch pages={groups.flatMap(({ items }) => items)} label={label} indent={1} {...selection}>
            {groups.map((group, index) =>
              group.label ? (
                <Branch key={index} pages={group.items} label={group.label} indent={5} {...selection}>
                  {renderPages(group.items, 16)}
                </Branch>
              ) : (
                <Box key={index}>{renderPages(group.items, 10)}</Box>
              )
            )}
          </Branch>
        </Box>
      ))}
    </>
  );
}
