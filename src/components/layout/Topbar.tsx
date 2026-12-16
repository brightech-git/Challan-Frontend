"use client";

import { Fragment } from "react";
import { Avatar, Box, Flex, HStack, Image, Menu, Portal, Text, chakra } from "@chakra-ui/react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { LuChevronDown, LuChevronRight, LuLogOut } from "react-icons/lu";
import { ColorModeButton } from "@/components/ui/color-mode";
import { useAuth, useMenuSections } from "@/hooks";
import { MobileNav } from "./MobileNav";
import { getCurrentPage } from "./nav-items";
import { TOPBAR_HEIGHT } from "./Sidebar";

export function Topbar() {
  const { user, logout } = useAuth();
  const item = getCurrentPage(usePathname());
  const sections = useMenuSections();
  // The module and sub-module the page is in.
  const parents = sections.flatMap((section) =>
    section.groups
      .filter(({ items }) => items.some(({ href }) => href === item?.href))
      .flatMap((group) => (group.label ? [section.label, group.label] : [section.label]))
  );

  return (
    <Flex
      as="header"
      className="no-print"
      position="sticky"
      top={0}
      zIndex="docked"
      h={TOPBAR_HEIGHT}
      align="center"
      justify="space-between"
      gap={4}
      px={{ base: 3, md: 5 }}
      bg="bg.panel"
      borderBottomWidth="1px"
      boxShadow="header"
    >
      <HStack gap={{ base: 2, md: 4 }} minW={0}>
        <MobileNav />
        <HStack asChild gap={2.5} flexShrink={0}>
          <NextLink href="/dashboard">
            <Image src="/icon.png" alt="" boxSize="30px" borderRadius="md" />
            <Text fontSize="lg" fontWeight="bold" letterSpacing="tight">
              Challan
            </Text>
          </NextLink>
        </HStack>

        {item && (
          <HStack
            as="nav"
            aria-label="Breadcrumb"
            display={{ base: "none", sm: "flex" }}
            gap={1.5}
            minW={0}
            ps={4}
            borderStartWidth="1px"
            fontSize="sm"
            whiteSpace="nowrap"
          >
            {parents.map((label, index) => (
              <Fragment key={index}>
                <Text color="fg.muted">{label}</Text>
                <Box color="fg.subtle" aria-hidden="true">
                  <LuChevronRight size={14} />
                </Box>
              </Fragment>
            ))}
            <Text fontWeight="semibold" truncate aria-current="page">
              {item.label}
            </Text>
          </HStack>
        )}
      </HStack>

      <HStack gap={{ base: 1, md: 2 }} flexShrink={0}>
        <ColorModeButton />
        <Menu.Root positioning={{ placement: "bottom-end" }}>
          <Menu.Trigger asChild>
            <chakra.button
              type="button"
              aria-label="Account menu"
              display="flex"
              alignItems="center"
              gap={2.5}
              py={1}
              ps={1}
              pe={2}
              borderRadius="lg"
              borderWidth="1px"
              borderColor="transparent"
              cursor="pointer"
              transition="background 0.15s ease, border-color 0.15s ease"
              _hover={{ bg: "brandTint", borderColor: "border" }}
              _focusVisible={{ outline: "2px solid", outlineColor: "brand.focusRing" }}
            >
              <Avatar.Root size="sm" bgImage="{gradients.brand}" color="white">
                <Avatar.Fallback name={user?.name ?? "?"} />
              </Avatar.Root>
              <Text
                display={{ base: "none", sm: "block" }}
                fontSize="sm"
                fontWeight="semibold"
                maxW="160px"
                truncate
              >
                {user?.name}
              </Text>
              <Box color="fg.muted" aria-hidden="true">
                <LuChevronDown size={14} />
              </Box>
            </chakra.button>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content>
                <Menu.Item value="logout" onClick={logout} color="fg.error">
                  <LuLogOut />
                  Log out
                </Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </HStack>
    </Flex>
  );
}
