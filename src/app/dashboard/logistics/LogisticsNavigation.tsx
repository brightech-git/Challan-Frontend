"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box, Button, HStack } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { useAccess } from "@/hooks";
import type { MenuId } from "@/lib/permissions";

const pages: { href: string; label: string; title: string; menuId: MenuId }[] = [
  {
    href: "/dashboard/logistics",
    label: "Create Sheet",
    title: "Create Logistics Sheet",
    menuId: "LOGISTICS_CREATE",
  },
  {
    href: "/dashboard/logistics-sheets",
    label: "Saved Sheets",
    title: "Saved Logistics Sheets",
    menuId: "LOGISTICS_SAVED",
  },
];

export default function LogisticsNavigation({ actions }: { actions?: ReactNode }) {
  const { can } = useAccess();
  const pathname = usePathname().replace(/\/+$/, "");
  return (
    <HStack
      justify="space-between"
      gap={4}
      borderBottomWidth="1px"
      pb={3}
      mb={2}
      flexWrap="wrap"
    >
      <Box
        as="nav"
        aria-label="Logistics pages"
        display="flex"
        gap={2}
        flexShrink={0}
      >
        {pages.filter(({ menuId }) => can(menuId, "view")).map(({ href, label }) => (
          <Button
            key={href}
            size="sm"
            variant={pathname === href ? "solid" : "outline"}
            asChild
          >
            <Link
              href={href}
              aria-current={pathname === href ? "page" : undefined}
            >
              {label}
            </Link>
          </Button>
        ))}
      </Box>
      {actions && <HStack gap={2} flexWrap="wrap">{actions}</HStack>}
    </HStack>
  );
}
