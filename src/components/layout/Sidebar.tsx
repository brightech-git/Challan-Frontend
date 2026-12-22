"use client";

import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useId, useState } from "react";
import { Avatar, Box, HStack, Stack, Text, chakra } from "@chakra-ui/react";
import type { IconType } from "react-icons";
import { LuChevronLeft, LuChevronRight, LuLogOut } from "react-icons/lu";
import { useAccess, useAuth, useMenuSections } from "@/hooks";
import { filterSections, type MenuSection } from "@/lib/menu-sections";
import { dashboardLink, isNavItemActive, type NavItem } from "./nav-items";

const NavLink = chakra(NextLink);
/** Height of the sticky header; the rail is offset by the same amount. */
export const TOPBAR_HEIGHT = "54px";

const focusRing = { outline: "2px solid", outlineColor: "brand.focusRing", outlineOffset: "-2px" };

/** Small rounded tile behind every sidebar icon; filled when current. */
function IconTile({ icon: Icon, tone = "idle" }: { icon: IconType; tone?: "idle" | "open" | "current" }) {
  const styles = {
    idle: { bg: "sidebar.tileBg", color: "sidebar.tileFg" },
    open: { bg: "sidebar.activeBg", color: "sidebar.activeFg" },
    current: { bg: "brand.solid", color: "white", boxShadow: "tile" },
  }[tone];

  return (
    <Box
      as="span"
      display="inline-flex"
      alignItems="center"
      justifyContent="center"
      boxSize={7}
      flexShrink={0}
      borderRadius="sm"
      transition="background 0.15s ease, color 0.15s ease"
      aria-hidden="true"
      {...styles}
    >
      <Icon size={16} />
    </Box>
  );
}

function SidebarLink({
  item,
  pathname,
  collapsed = false,
  nested = false,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  collapsed?: boolean;
  nested?: boolean;
  onNavigate?: () => void;
}) {
  const active = isNavItemActive(pathname, item.href);

  return (
    <NavLink
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      position="relative"
      display="flex"
      alignItems="center"
      gap={2.5}
      justifyContent={collapsed ? "center" : "flex-start"}
      px={2}
      py={1.5}
      borderRadius="md"
      fontSize="13px"
      fontWeight={active || !nested ? "semibold" : "normal"}
      bg={active ? "sidebar.activeBg" : "transparent"}
      color={active ? "sidebar.activeFg" : "sidebar.fg"}
      _hover={{ bg: active ? "sidebar.activeBg" : "sidebar.hoverBg", color: "sidebar.activeFg" }}
      _focusVisible={focusRing}
      _before={
        active
          ? {
              content: '""',
              position: "absolute",
              insetStart: 0,
              top: "7px",
              bottom: "7px",
              width: "3px",
              borderRadius: "full",
              bg: "brand.solid",
            }
          : undefined
      }
      transition="background 0.15s ease, color 0.15s ease"
    >
      <IconTile icon={item.icon} tone={active ? "current" : "idle"} />
      {!collapsed && (
        <Box as="span" truncate>
          {item.label}
        </Box>
      )}
    </NavLink>
  );
}

/** The menu itself, shared by the desktop rail and the phone drawer. */
export function SidebarContent({
  collapsed = false,
  onExpand,
  onNavigate,
}: {
  collapsed?: boolean;
  /** Called when a category is picked while collapsed. */
  onExpand?: () => void;
  /** Called when a page link is followed (the drawer closes itself). */
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const menuId = useId();
  const { user, logout } = useAuth();
  const { can, roleName } = useAccess();
  // Only pages the user's role can view, and only sections that still have one.
  const sections = filterSections(
    useMenuSections(),
    (page) => !page.hidden && can(page.menuId, "view")
  );
  const isCurrent = (section: MenuSection) =>
    section.groups.some(({ items }) => items.some((item) => isNavItemActive(pathname, item.href)));
  // undefined until the user opens or closes a section: the current page's one is open.
  const [pickedSection, setPickedSection] = useState<string | null | undefined>(undefined);
  const expandedSection = pickedSection === undefined ? sections.find(isCurrent)?.key : pickedSection;

  const toggleSection = (key: string) => {
    if (collapsed) {
      onExpand?.();
      setPickedSection(key);
      return;
    }

    setPickedSection(expandedSection === key ? null : key);
  };

  return (
    <>
      <Stack as="nav" aria-label="Dashboard navigation" flex={1} minH={0} gap={1} overflowX="hidden" overflowY="auto">
        <SidebarLink item={dashboardLink} pathname={pathname} collapsed={collapsed} onNavigate={onNavigate} />
        {sections.map((section, index) => {
          const { key, label, icon, groups } = section;
          const open = !collapsed && expandedSection === key;
          const hasCurrent = isCurrent(section);
          const panelId = `${menuId}-${index}`;

          return (
            <Box key={key}>
              <chakra.button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                aria-label={collapsed ? label : undefined}
                title={collapsed ? label : undefined}
                onClick={() => toggleSection(key)}
                display="flex"
                w="full"
                alignItems="center"
                justifyContent={collapsed ? "center" : "flex-start"}
                gap={2.5}
                px={2}
                py={1.5}
                borderRadius="md"
                fontSize="13px"
                fontWeight="semibold"
                color={hasCurrent ? "sidebar.activeFg" : "sidebar.fg"}
                _hover={{ bg: "sidebar.hoverBg", color: "sidebar.activeFg" }}
                _focusVisible={focusRing}
                transition="background 0.15s ease, color 0.15s ease"
                cursor="pointer"
              >
                <IconTile icon={icon} tone={hasCurrent ? "open" : "idle"} />
                {!collapsed && (
                  <>
                    <Box as="span" flex={1} textAlign="start">{label}</Box>
                    <Box
                      as="span"
                      transform={open ? "rotate(90deg)" : undefined}
                      transition="transform 0.15s ease"
                      aria-hidden="true"
                    >
                      <LuChevronRight size={16} />
                    </Box>
                  </>
                )}
              </chakra.button>
              <Stack
                id={panelId}
                display={open ? "flex" : "none"}
                gap={0.5}
                ms="22px"
                my={1}
                ps={1.5}
                borderStartWidth="1px"
                borderColor="sidebar.border"
              >
                {groups.map((group, groupIndex) => (
                  <Fragment key={groupIndex}>
                    {group.label && (
                      <Text px={2} pt={1.5} fontSize="11px" fontWeight="semibold" color="fg.muted">
                        {group.label}
                      </Text>
                    )}
                    {group.items.map((item) => (
                      <SidebarLink key={item.href} item={item} pathname={pathname} nested onNavigate={onNavigate} />
                    ))}
                  </Fragment>
                ))}
              </Stack>
            </Box>
          );
        })}
      </Stack>

      <Box
        borderWidth={collapsed ? 0 : "1px"}
        borderRadius="lg"
        bg={collapsed ? "transparent" : "bg.subtle"}
        p={collapsed ? 0 : 1}
      >
        {!collapsed && (
          <HStack px={2} py={1.5} gap={2}>
            <Avatar.Root size="2xs" bg="sidebar.activeBg" color="sidebar.activeFg">
              <Avatar.Fallback name={user?.name ?? "?"} />
            </Avatar.Root>
            <Box minW={0}>
              <Text fontSize="xs" fontWeight="medium" truncate>{user?.name}</Text>
              {roleName && <Text fontSize="11px" color="fg.muted" truncate>{roleName}</Text>}
            </Box>
          </HStack>
        )}
        <chakra.button
          type="button"
          onClick={logout}
          aria-label={collapsed ? "Log out" : undefined}
          title={collapsed ? "Log out" : undefined}
          display="flex"
          w="full"
          alignItems="center"
          justifyContent={collapsed ? "center" : "flex-start"}
          gap={2.5}
          px={2}
          py={2}
          borderRadius="md"
          fontSize="13px"
          color="fg.muted"
          cursor="pointer"
          _hover={{ bg: "bg.error", color: "fg.error" }}
          _focusVisible={focusRing}
        >
          <LuLogOut size={16} aria-hidden="true" />
          {!collapsed && "Log out"}
        </chakra.button>
      </Box>
    </>
  );
}

/** Desktop rail. Phones use MobileNav.tsx instead. */
export function Sidebar() {
  const pathname = usePathname();
  return <DesktopSidebar key={pathname} />;
}

function DesktopSidebar() {
  const [collapsed, setCollapsed] = useState(true);

  const updateCollapsed = (next: boolean) => {
    setCollapsed(next);
  };

  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <Box
      className="no-print"
      onMouseEnter={() => updateCollapsed(false)}
      onMouseLeave={() => updateCollapsed(true)}
      onFocusCapture={() => updateCollapsed(false)}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) updateCollapsed(true); }}
      display={{ base: "none", md: "block" }}
      position="sticky"
      top={`calc(${TOPBAR_HEIGHT} + 8px)`}
      alignSelf="flex-start"
      flexShrink={0}
      h={`calc(100dvh - ${TOPBAR_HEIGHT} - 16px)`}
      w={collapsed ? "56px" : "254px"}
      ms={2}
      my={2}
      transition="width 0.2s ease"
    >
      <Stack
        h="full"
        gap={2}
        p={2}
        overflow="hidden"
        borderWidth="1px"
        borderColor="sidebar.border"
        borderRadius="xl"
        bg="bg.panel"
        boxShadow="rail"
      >
        <SidebarContent collapsed={collapsed} onExpand={() => updateCollapsed(false)} onNavigate={() => updateCollapsed(true)} />
      </Stack>

      {/* Tab on the sidebar's right edge. */}
      <chakra.button
        type="button"
        aria-label={toggleLabel}
        aria-expanded={!collapsed}
        title={toggleLabel}
        onClick={() => updateCollapsed(!collapsed)}
        position="absolute"
        top="50%"
        insetStart="calc(100% - 1px)"
        transform="translateY(-50%)"
        display="flex"
        alignItems="center"
        justifyContent="center"
        h={14}
        w={5}
        borderWidth="1px"
        borderStartWidth={0}
        borderColor="sidebar.border"
        borderEndRadius="lg"
        bg="bg.panel"
        color="fg.muted"
        cursor="pointer"
        _hover={{ bg: "sidebar.hoverBg", color: "sidebar.activeFg" }}
        _focusVisible={focusRing}
      >
        {collapsed ? <LuChevronRight size={14} /> : <LuChevronLeft size={14} />}
      </chakra.button>
    </Box>
  );
}
