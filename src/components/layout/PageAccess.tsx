"use client";

import { useState, type ReactNode } from "react";
import { Button, Center, Stack, Text } from "@chakra-ui/react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { LuLock } from "react-icons/lu";
import { useAccess } from "@/hooks";
import { PageActionsContext } from "./PageActions";
import { PageHeader } from "./PageHeader";
import { dashboardLink, getCurrentPage } from "./nav-items";

/** Shows the page only if the user's role can view it. */
export function PageAccess({ children }: { children: ReactNode }) {
  const { can } = useAccess();
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const menuId = getCurrentPage(usePathname())?.menuId;

  if (!menuId || can(menuId, "view")) {
    return (
      <PageActionsContext value={actions}>
        <PageHeader actionsRef={setActions} />
        {children}
      </PageActionsContext>
    );
  }

  return (
    <Center minH="50vh">
      <Stack align="center" gap={3} textAlign="center" maxW="sm">
        <Center boxSize={12} borderRadius="full" bg="brand.subtle" color="brand.fg" aria-hidden="true">
          <LuLock size={20} />
        </Center>
        <Text as="h1" fontWeight="semibold">You don&apos;t have access to this page</Text>
        <Text fontSize="sm" color="fg.muted">Ask an administrator to add it to your role, then sign in again.</Text>
        <Button size="sm" variant="outline" asChild>
          <NextLink href={dashboardLink.href}>Go to dashboard</NextLink>
        </Button>
      </Stack>
    </Center>
  );
}
