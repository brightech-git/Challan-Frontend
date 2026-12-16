"use client";

import { Alert, Button, Center, Spinner, Tabs, Text } from "@chakra-ui/react";
import { LuDatabase, LuDownload, LuFileText, LuLayers, LuListTree } from "react-icons/lu";
import { HierarchyTab } from "@/components/menu-master/HierarchyTab";
import { ContentTab, ModuleTab, SubModuleTab } from "@/components/menu-master/RecordTabs";
import { useLoadSidebar, useMenuAccess, useMenuRecords } from "@/hooks";
import { planSidebarLoad } from "@/lib/menu-sections";

const tabs = [
  { value: "module", label: "Module", icon: LuDatabase, Content: ModuleTab },
  { value: "subModule", label: "Sub Module", icon: LuLayers, Content: SubModuleTab },
  { value: "content", label: "Contents", icon: LuFileText, Content: ContentTab },
  { value: "view", label: "View Hierarchy", icon: LuListTree, Content: HierarchyTab },
];

/** What "Load from sidebar" would save; empty when nothing is missing. */
function describePlan(plan: ReturnType<typeof planSidebarLoad>) {
  const groups = plan.flatMap((section) => section.groups);
  const counts: [number, string, string][] = [
    [plan.filter((section) => !section.module).length, "new module", "new modules"],
    [groups.filter(({ name, subModule }) => name && !subModule).length, "new sub module", "new sub modules"],
    [groups.reduce((sum, { added }) => sum + added.length, 0), "new content", "new contents"],
    [
      groups.reduce((sum, { moved }) => sum + moved.length, 0),
      "content moved into its sub module",
      "contents moved into their sub modules",
    ],
  ];
  return counts
    .filter(([value]) => value)
    .map(([value, one, many]) => `${value} ${value === 1 ? one : many}`)
    .join(", ");
}

export default function MenuMasterPage() {
  const allowed = useMenuAccess("MENU_MASTER");
  const { data: modules, error } = useMenuRecords();
  const loadSidebar = useLoadSidebar();

  if (error) {
    return (
      <Center py={10} px={4}>
        <Text role="alert" color="fg.error" textAlign="center">
          {error.message}. Check that the backend is running its latest version.
        </Text>
      </Center>
    );
  }
  if (!modules) return <Center py={10}><Spinner /></Center>;

  const missing = describePlan(planSidebarLoad(modules));

  return (
    <>
      {missing && (
        <Alert.Root status="info" mb={4} borderRadius="lg" alignItems="center" flexWrap="wrap">
          <Alert.Indicator />
          <Alert.Content flex="1 1 240px">
            <Alert.Title>Some sidebar sections aren&apos;t in the menu yet</Alert.Title>
            <Alert.Description>Loading them saves {missing}.</Alert.Description>
          </Alert.Content>
          {allowed.add && allowed.del && (
            <Button size="sm" loading={loadSidebar.isPending} onClick={() => loadSidebar.mutate(modules)}>
              <LuDownload /> Load from sidebar
            </Button>
          )}
        </Alert.Root>
      )}
      <Tabs.Root defaultValue="module" variant="enclosed" fitted lazyMount unmountOnExit>
        <Tabs.List mb={3} w="full" overflowX="auto">
          {tabs.map(({ value, label, icon: Icon }) => (
            <Tabs.Trigger key={value} value={value} whiteSpace="nowrap">
              <Icon aria-hidden="true" /> {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {tabs.map(({ value, Content }) => (
          <Tabs.Content key={value} value={value} p={0}>
            <Content modules={modules} />
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </>
  );
}
