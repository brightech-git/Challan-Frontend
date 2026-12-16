"use client";

import { Box, Card, Flex, SimpleGrid, Text } from "@chakra-ui/react";
import { LuBuilding2, LuGem, LuReceipt, LuUsers } from "react-icons/lu";
import { navCategories } from "@/components/layout/nav-items";
import { useAccess, useCompanies, useMetalMasts, useTranWts, useUsers } from "@/hooks";

function StatCard({
  label,
  value,
  icon,
  accent = "brand",
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  accent?: "brand" | "secondary";
}) {
  return (
    <Card.Root size="sm" transition="border-color 0.15s ease" _hover={{ borderColor: "brand.border" }}>
      <Card.Body>
        <Flex align="center" gap={4}>
          <Flex
            align="center"
            justify="center"
            boxSize={12}
            flexShrink={0}
            borderRadius="lg"
            bg={`${accent}.subtle`}
            color={`${accent}.fg`}
            fontSize="xl"
            aria-hidden="true"
          >
            {icon}
          </Flex>
          <Box minW={0}>
            <Text color="fg.muted" fontSize="sm">
              {label}
            </Text>
            <Text fontSize="2xl" lineHeight="1.3" fontWeight="semibold" letterSpacing="tight">
              {value}
            </Text>
          </Box>
        </Flex>
      </Card.Body>
    </Card.Root>
  );
}

const countOf = ({ data, isLoading }: { data?: unknown[]; isLoading: boolean }) =>
  data?.length ?? (isLoading ? "…" : 0);

// One component per card, so a card the role can't see never loads its data.
const CompaniesCard = () => (
  <StatCard label="Companies" value={countOf(useCompanies())} icon={<LuBuilding2 />} />
);
const MetalsCard = () => (
  <StatCard label="Metals" value={countOf(useMetalMasts())} icon={<LuGem />} />
);
const UsersCard = () => (
  <StatCard label="Users" value={countOf(useUsers())} icon={<LuUsers />} accent="secondary" />
);
const TransactionsCard = () => (
  <StatCard label="Transactions" value={countOf(useTranWts())} icon={<LuReceipt />} accent="secondary" />
);

const cards = [
  { menuId: "COMPANY_MASTER", Content: CompaniesCard },
  { menuId: "METAL_MASTER", Content: MetalsCard },
  { menuId: "USER_MASTER", Content: UsersCard },
  { menuId: "TRANSACTION_ENTRIES", Content: TransactionsCard },
] as const;

export default function DashboardHomePage() {
  const { can } = useAccess();
  const hasAnyPage = Object.values(navCategories).some(({ items }) =>
    items.some((item) => item.menuId && can(item.menuId, "view"))
  );

  if (!hasAnyPage) {
    return (
      <Text color="fg.muted">
        You don&apos;t have access to any pages yet. Ask an administrator to set up your role, then sign in again.
      </Text>
    );
  }

  return (
    <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4}>
      {cards.map(({ menuId, Content }) => can(menuId, "view") && <Content key={menuId} />)}
    </SimpleGrid>
  );
}
