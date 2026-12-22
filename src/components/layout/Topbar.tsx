"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { financeMasterService } from "@/services/financeMasterService";
import { companyDetailsService } from "@/services/companyDetailsService";
import { loginCostCenters } from "@/lib/loginCostCenters";
import { setStoredUser } from "@/lib/auth-storage";
import { Avatar, Box, Flex, HStack, IconButton, Image, Menu, Portal, Text, chakra } from "@chakra-ui/react";
import NextLink from "next/link";
import { LuChevronDown, LuLogOut, LuPalette } from "react-icons/lu";
import { ColorModeButton } from "@/components/ui/color-mode";
import { useAuth } from "@/hooks";
import { MobileNav } from "./MobileNav";
import { TOPBAR_HEIGHT } from "./Sidebar";
import { themeSetupLink } from "./nav-items";

export function Topbar() {
  const { user, logout } = useAuth();
  const [costMenuOpen, setCostMenuOpen] = useState(false);
  const companies = useQuery({ queryKey: ["companyDetails"], queryFn: companyDetailsService.list, enabled: !!user });
  const activeCompanies = (companies.data ?? []).filter((company) => company.active);
  const company = activeCompanies.find((company) => typeof company.costId === "string"
    && company.costId.split(",").some((id) => id.trim().toUpperCase() === user?.selectedCostId?.trim().toUpperCase()))
    ?? activeCompanies[0];
  const companyName = company?.companyName || "Challan";
  const logo = company?.logoUrl;
  const logoSrc = logo && (/^https?:\/\//i.test(logo) ? logo
    : `${(process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? "").replace(/\/$/, "")}/${logo.replace(/^\//, "")}`);
  const centers = useQuery({ queryKey: ["financeMaster", "cost", user?.userId], queryFn: () => financeMasterService.list("cost"), enabled: costMenuOpen && !!user });
  const eligibleCenters = loginCostCenters(centers.data ?? [], user?.centLogin, user?.userCostId);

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
        <HStack asChild gap={2.5} minW={0}>
          <NextLink href="/dashboard">
            <Image src={logoSrc || "/icon.png"} alt={companyName} boxSize="34px" objectFit="contain" flexShrink={0} borderRadius="md" />
            <Text fontSize={{ base: "sm", md: "md" }} fontWeight="bold" letterSpacing="tight" maxW={{ base: "130px", md: "320px" }} truncate title={companyName}>
              {companyName}
            </Text>
          </NextLink>
        </HStack>

      </HStack>

      <HStack gap={{ base: 1, md: 2 }} flexShrink={0}>
        {user?.selectedCostId && <Menu.Root open={costMenuOpen} onOpenChange={({ open }) => setCostMenuOpen(open)} positioning={{ placement: "bottom-end" }}>
          <Menu.Trigger asChild><chakra.button type="button" aria-label="Change cost center" bg="brand.subtle" color="brand.fg" borderRadius="md" px={2.5} py={1}
          maxW={{ base: "100px", md: "260px" }} textAlign="left" cursor="pointer" title={`${user.selectedCostId} — ${user.selectedCostName ?? user.selectedCostId}`}>
          <HStack gap={1}><Text fontSize="xs" fontWeight="semibold" truncate>{user.selectedCostId}<Box as="span" display={{ base: "none", md: "inline" }}> — {user.selectedCostName ?? user.selectedCostId}</Box></Text><LuChevronDown size={12} /></HStack>
        </chakra.button></Menu.Trigger>
        <Portal><Menu.Positioner><Menu.Content maxH="300px" overflowY="auto" minW="240px">
          {centers.isLoading && <Text p={2} fontSize="sm" role="status">Loading cost centers…</Text>}
          {centers.error && <Menu.Item value="retry" onClick={() => void centers.refetch()}>Could not load centers. Retry</Menu.Item>}
          {!centers.isLoading && !centers.error && !eligibleCenters.length && <Text p={2} fontSize="sm">No permitted active cost centers.</Text>}
          {!centers.error && eligibleCenters.map((center) => <Menu.Item key={center.costId} value={center.costId!}
            bg={user.selectedCostId === center.costId ? "brand.subtle" : undefined}
            onClick={() => { if (center.costId) setStoredUser({ ...user, selectedCostId: center.costId, selectedCostName: center.costName ?? center.costId }); }}>
            {center.costId} — {center.costName}{user.selectedCostId === center.costId ? " ✓" : ""}
          </Menu.Item>)}
        </Menu.Content></Menu.Positioner></Portal>
        </Menu.Root>}
        <ColorModeButton />
        <IconButton asChild size="sm" variant="ghost" aria-label="Open theme setup" title="Theme Setup"><NextLink href={themeSetupLink.href}><LuPalette /></NextLink></IconButton>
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
