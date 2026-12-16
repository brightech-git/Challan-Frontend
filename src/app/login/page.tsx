"use client";

import { Box, Center, Flex, Heading, HStack, Image, Stack, Text } from "@chakra-ui/react";
import { LuBuilding2, LuChartNoAxesColumn, LuPrinter } from "react-icons/lu";
import { DynamicForm, FieldConfig, FormValues } from "@/components/form";
import { ColorModeButton } from "@/components/ui/color-mode";
import { useAuth } from "@/hooks";

const loginFields: FieldConfig[] = [
  { name: "name", label: "Username", type: "text", required: true, colSpan: 1 },
  { name: "password", label: "Password", type: "password", required: true, colSpan: 1 },
];

const features = [
  { icon: LuBuilding2, title: "Companies and metals", description: "Keep your master details in one place." },
  { icon: LuPrinter, title: "Challans and forms", description: "Generate, print and download documents." },
  { icon: LuChartNoAxesColumn, title: "Transaction reports", description: "Filter by date and export to PDF or Excel." },
];

function Brand() {
  return (
    <HStack gap={3}>
      <Image src="/icon.png" alt="" boxSize="44px" borderRadius="lg" />
      <Text fontSize="xl" fontWeight="semibold" letterSpacing="tight">
        Challan
      </Text>
    </HStack>
  );
}

export default function LoginPage() {
  const { login, isLoggingIn, loginError } = useAuth();

  const handleSubmit = async (values: FormValues) => {
    await login({
      name: String(values.name ?? ""),
      password: String(values.password ?? ""),
    });
  };

  return (
    <Flex minH="100vh" position="relative">
      <ColorModeButton position="absolute" top={4} insetEnd={4} />
      <Flex
        display={{ base: "none", lg: "flex" }}
        flex={1}
        direction="column"
        px={{ lg: 12, xl: 20 }}
        py={10}
        bg="brandTint"
        borderEndWidth="1px"
        borderColor="sidebar.border"
        borderEndRadius="48px"
      >
        <Brand />
        <Stack flex={1} justify="center" w="full" maxW="lg" mx="auto" gap={0} py={8}>
          <Heading as="p" fontSize={{ lg: "4xl", xl: "5xl" }} lineHeight="1.15" fontWeight="semibold" letterSpacing="tight">
            Every challan,
            <Box as="span" display="block" color="primary">
              in one place.
            </Box>
          </Heading>
          <Text mt={5} maxW="sm" color="fg.muted" lineHeight="1.75">
            Record transactions, prepare logistics sheets and print your documents.
          </Text>
          <Stack mt={10} gap={3}>
            {features.map(({ icon: Icon, title, description }) => (
              <HStack key={title} gap={4} p={4} bg="bg.panel" borderWidth="1px" borderRadius="xl">
                <Center boxSize={10} flexShrink={0} borderRadius="lg" bg="brand.subtle" color="brand.fg" aria-hidden="true">
                  <Icon size={20} />
                </Center>
                <Box>
                  <Text fontSize="sm" fontWeight="medium">{title}</Text>
                  <Text fontSize="xs" color="fg.muted">{description}</Text>
                </Box>
              </HStack>
            ))}
          </Stack>
        </Stack>
      </Flex>

      <Center flex={1} px={{ base: 5, sm: 10 }} py={10}>
        <Stack w="full" maxW="md" gap={6}>
          <Box display={{ lg: "none" }}>
            <Brand />
          </Box>
          <Box
            overflow="hidden"
            bg="bg.panel"
            borderWidth="1px"
            borderRadius="2xl"
            boxShadow="rail"
          >
            <Box h="4px" bgImage="{gradients.brand}" />
            <Box p={{ base: 6, sm: 9 }}>
              <Heading as="h1" fontSize="2xl" fontWeight="semibold" letterSpacing="tight" mb={1}>
                Welcome back
              </Heading>
              <Text color="fg.muted" fontSize="sm" mb={7}>
                Enter your username and password to continue.
              </Text>

              <DynamicForm
                fields={loginFields}
                columns={1}
                onSubmit={handleSubmit}
                isSubmitting={isLoggingIn}
                formError={loginError}
                submitLabel="Sign in"
                submitFullWidth
              />
            </Box>
          </Box>
        </Stack>
      </Center>
    </Flex>
  );
}
