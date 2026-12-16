"use client";

import { useState, type ReactNode } from "react";
import { Badge, Box, Center, HStack, SimpleGrid, Stack, Text, chakra } from "@chakra-ui/react";
import type { IconType } from "react-icons";
import { LuChevronDown, LuDatabase, LuFileText, LuLayers } from "react-icons/lu";
import type { MenuRecord, ModuleRecord } from "@/types";

function Branch({
  record,
  icon: Icon,
  colorPalette,
  badges,
  children,
}: {
  record: MenuRecord;
  icon: IconType;
  colorPalette: string;
  badges: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Box
      colorPalette={colorPalette}
      borderWidth="1px"
      borderColor={open ? "colorPalette.muted" : "border"}
      borderRadius="lg"
      overflow="hidden"
    >
      <chakra.button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        display="flex"
        w="full"
        alignItems="center"
        gap={3}
        px={4}
        py={3}
        textAlign="start"
        cursor="pointer"
        _hover={{ bg: "brandTint" }}
      >
        <Center boxSize={8} flexShrink={0} borderRadius="md" bg="colorPalette.subtle" color="colorPalette.fg">
          <Icon size={15} aria-hidden="true" />
        </Center>
        <HStack flex={1} gap={2} flexWrap="wrap">
          <Text fontSize="sm" fontWeight="bold">{record.name}</Text>
          {badges}
          {!record.active && <Badge colorPalette="red">Inactive</Badge>}
        </HStack>
        <Box color="colorPalette.fg" transition="transform 0.2s" transform={open ? undefined : "rotate(-90deg)"}>
          <LuChevronDown size={16} aria-hidden="true" />
        </Box>
      </chakra.button>
      {open && <Box px={4} py={3} borderTopWidth="1px">{children}</Box>}
    </Box>
  );
}

function Contents({ contents }: { contents: MenuRecord[] }) {
  if (!contents.length) return null;
  return (
    <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} gap={2}>
      {contents.map((content) => (
        <HStack key={content.id} justify="space-between" px={3} py={2} borderWidth="1px" borderRadius="md">
          <Text fontSize="xs">{content.name}</Text>
          {content.active ? (
            <Box color="purple.fg"><LuFileText size={13} aria-hidden="true" /></Box>
          ) : (
            <Badge size="xs" colorPalette="red">Inactive</Badge>
          )}
        </HStack>
      ))}
    </SimpleGrid>
  );
}

const CountBadge = ({ colorPalette, value, noun }: { colorPalette: string; value: number; noun: string }) => (
  <Badge colorPalette={colorPalette} borderRadius="full">{value} {noun}{value === 1 ? "" : "s"}</Badge>
);

/** Read-only view of every module, sub-module and content. */
export function HierarchyTab({ modules }: { modules: ModuleRecord[] }) {
  return (
    <Box borderWidth="1px" borderRadius="xl" bg="bg.panel" boxShadow="card">
      <HStack px={5} py={4} justify="space-between" borderBottomWidth="1px">
        <Box>
          <Text as="h2" fontSize="sm" fontWeight="bold">Module Hierarchy</Text>
          <Text fontSize="xs" color="fg.muted">Expand modules and sub modules to see their contents</Text>
        </Box>
        <CountBadge colorPalette="orange" value={modules.length} noun="Module" />
      </HStack>
      <Stack gap={3} p={4}>
        {!modules.length && <Text py={10} textAlign="center" color="fg.muted">No modules yet</Text>}
        {modules.map((entry) => (
          <Branch
            key={entry.id}
            record={entry}
            icon={LuDatabase}
            colorPalette="blue"
            badges={
              <>
                <CountBadge colorPalette="green" value={entry.subModules.length} noun="Sub Module" />
                <CountBadge
                  colorPalette="purple"
                  value={[entry, ...entry.subModules].reduce((sum, { contents }) => sum + contents.length, 0)}
                  noun="Content"
                />
              </>
            }
          >
            <Stack gap={3}>
              <Contents contents={entry.contents} />
              {entry.subModules.map((sub) => (
                <Branch
                  key={sub.id}
                  record={sub}
                  icon={LuLayers}
                  colorPalette="green"
                  badges={<CountBadge colorPalette="purple" value={sub.contents.length} noun="Content" />}
                >
                  <Contents contents={sub.contents} />
                </Branch>
              ))}
            </Stack>
          </Branch>
        ))}
      </Stack>
    </Box>
  );
}
