import { Box, Flex } from "@chakra-ui/react";
import { AuthGuard, PageAccess, Sidebar, Topbar } from "@/components/layout";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <Flex direction="column" minH="100vh">
        <Topbar />
        <Flex flex={1} minW={0}>
          <Sidebar />
          {/* The wider start padding leaves room for the sidebar's edge tab. */}
          <Box
            as="main"
            flex={1}
            minW={0}
            pt={2}
            pb={6}
            ps={{ base: 3, md: 8 }}
            pe={{ base: 3, md: 5 }}
            overflowX="auto"
          >
            <PageAccess>{children}</PageAccess>
          </Box>
        </Flex>
      </Flex>
    </AuthGuard>
  );
}
