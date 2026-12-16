"use client";

import { useState } from "react";
import { CloseButton, Drawer, HStack, IconButton, Image, Portal } from "@chakra-ui/react";
import { LuMenu } from "react-icons/lu";
import { SidebarContent } from "./Sidebar";

/** Menu button and slide-in navigation for screens too narrow for the rail. */
export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => setOpen(details.open)}
      placement="start"
      lazyMount
      unmountOnExit
    >
      <Drawer.Trigger asChild>
        <IconButton
          aria-label="Open menu"
          variant="ghost"
          color="fg"
          ms={-1}
          display={{ base: "inline-flex", md: "none" }}
        >
          <LuMenu />
        </IconButton>
      </Drawer.Trigger>
      <Portal>
        <Drawer.Backdrop display={{ md: "none" }} />
        <Drawer.Positioner display={{ md: "none" }}>
          <Drawer.Content maxW="min(300px, 85vw)">
            <Drawer.Header px={4} py={3} borderBottomWidth="1px">
              <HStack gap={2.5}>
                <Image src="/icon.png" alt="" boxSize="32px" borderRadius="md" />
                <Drawer.Title fontWeight="bold">Challan</Drawer.Title>
              </HStack>
            </Drawer.Header>
            <Drawer.Body display="flex" flexDirection="column" gap={2} p={2} minH={0} overflow="hidden">
              <SidebarContent onNavigate={() => setOpen(false)} />
            </Drawer.Body>
            <Drawer.CloseTrigger asChild>
              <CloseButton aria-label="Close menu" size="sm" />
            </Drawer.CloseTrigger>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}
