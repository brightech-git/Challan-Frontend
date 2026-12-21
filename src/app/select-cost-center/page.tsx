"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Box, Button, Center, Heading, Select, Spinner, Stack, Text, createListCollection } from "@chakra-ui/react";
import { useAuth } from "@/hooks";
import { financeMasterService } from "@/services/financeMasterService";
import { loginCostCenters } from "@/lib/loginCostCenters";
import { setStoredUser } from "@/lib/auth-storage";

const subscribe = () => () => {};
const client = () => true, server = () => false;
export default function SelectCostCenterPage() {
  const mounted = useSyncExternalStore(subscribe, client, server);
  const { user, logout } = useAuth();
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const centers = useQuery({ queryKey: ["financeMaster", "cost", user?.userId], queryFn: () => financeMasterService.list("cost"), enabled: !!user });
  const eligible = loginCostCenters(centers.data ?? [], user?.centLogin, user?.userCostId);
  const central = user?.centLogin?.trim().toUpperCase() === "Y";
  const auto = !central && eligible.length === 1 ? eligible[0] : undefined;
  useEffect(() => {
    if (!mounted) return;
    if (!user) { router.replace("/login"); return; }
    if (user.selectedCostId) { router.replace("/dashboard"); return; }
    if (!centers.isFetching && !centers.error && auto?.costId) {
      setStoredUser({ ...user, selectedCostId: auto.costId, selectedCostName: auto.costName ?? auto.costId });
      router.replace("/dashboard");
    }
  }, [mounted, user, auto?.costId, auto?.costName, centers.isFetching, centers.error, router]);
  const confirm = () => {
    const row = eligible.find((row) => row.costId === selected);
    if (!user || !row?.costId) return;
    setStoredUser({ ...user, selectedCostId: row.costId, selectedCostName: row.costName ?? row.costId });
    router.replace("/dashboard");
  };
  if (!mounted || !user || user.selectedCostId || centers.isLoading || (auto && !centers.error)) return <Center minH="100vh"><Spinner /></Center>;
  return <Center minH="100vh" bg="pageBg" p={4}><Box width="full" maxW="440px" borderWidth="1px" borderRadius="xl" bg="bg.panel" p={6}>
    <Stack gap={4}><Heading size="lg">Select Cost Center</Heading><Text fontSize="sm" color="fg.muted">{user.name} · {central ? "Choose an active cost center." : "Choose from your assigned active cost centers."}</Text>
      {centers.error ? <><Text role="alert" color="fg.error">{centers.error.message}</Text><Button variant="outline" onClick={() => void centers.refetch()}>Retry</Button></>
        : !eligible.length ? <Text role="alert" color="fg.error">{central ? "No active cost centers are available." : "No active cost center is assigned to you. Please ask your administrator to assign a cost center so you can access the application."}</Text>
        : <><Select.Root collection={createListCollection({ items: eligible.map((row) => ({ value: row.costId!, label: `${row.costId} — ${row.costName ?? row.costId}` })) })}
          value={selected ? [selected] : []} onValueChange={({ value }) => setSelected(value[0] ?? "")} positioning={{ sameWidth: true }}>
          <Select.Label>Cost Center</Select.Label><Select.Control><Select.Trigger><Select.ValueText placeholder="Select cost center" /></Select.Trigger><Select.IndicatorGroup><Select.Indicator /></Select.IndicatorGroup></Select.Control>
          <Select.Positioner><Select.Content maxH="260px" overflowY="auto">{eligible.map((row) => <Select.Item key={row.costId} item={{ value: row.costId!, label: `${row.costId} — ${row.costName}` }}><Select.ItemText>{row.costId} — {row.costName}</Select.ItemText><Select.ItemIndicator /></Select.Item>)}</Select.Content></Select.Positioner>
        </Select.Root><Button disabled={!eligible.some((row) => row.costId === selected) || centers.isFetching} onClick={confirm}>Continue</Button></>}
      <Button variant="ghost" onClick={logout}>Sign out</Button>
    </Stack>
  </Box></Center>;
}
