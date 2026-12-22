"use client";

import type { Ref } from "react";
import { Box, Flex, Heading, Text } from "@chakra-ui/react";
import { usePathname } from "next/navigation";
import { getCurrentPage } from "./nav-items";

/** Title banner shown above every dashboard page, driven by nav-items.ts. */
export function PageHeader({ actionsRef }: { actionsRef: Ref<HTMLDivElement> }) {
  const page = getCurrentPage(usePathname());
  if (!page || page.menuId === "PETTY_CASH_EXPENSES") return null;

  const { label, description, icon: Icon } = page;

  return (
    <Flex
      className="no-print"
      align="center"
      gap={3}
      px={4}
      py={2}
      mb={3}
      borderRadius="lg"
      borderWidth="1px"
      borderColor="sidebar.border"
      bgImage="{gradients.banner}"
    >
      <Flex
        align="center"
        justify="center"
        boxSize={8}
        flexShrink={0}
        borderRadius="md"
        bgImage="{gradients.brand}"
        color="white"
        boxShadow="tile"
        aria-hidden="true"
      >
        <Icon size={16} />
      </Flex>
      <Box minW={0} flex={1}>
        <Heading as="h1" fontSize="md" lineHeight="1.3" fontWeight="semibold" letterSpacing="tight">
          {label}
        </Heading>
        <Text fontSize="xs" color="fg.muted">
          {description}
        </Text>
      </Box>
      {/* Filled by PageActions. */}
      <Flex ref={actionsRef} gap={2} flexShrink={0} />
    </Flex>
  );
}
