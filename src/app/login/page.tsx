"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Box, Button, Center, Field, Flex, Heading, HStack, Image, Input, Portal, Select, Stack, Text, createListCollection } from "@chakra-ui/react";
import { LuBuilding2, LuChartNoAxesColumn, LuPrinter } from "react-icons/lu";
import { userService } from "@/services/userService";
import { ColorModeButton } from "@/components/ui/color-mode";
import { useAuth } from "@/hooks";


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
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const passwordRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const users = useQuery({ queryKey: ["loginActiveUsers"], queryFn: () => userService.getActive() });
  const activeUsers = (users.data ?? []).filter((user) => user.active);
  const collection = createListCollection({ items: [...new Set(activeUsers.map((user) => user.name))].map((name) => ({ label: name, value: name })) });

  const handleSubmit = async () => {
    if (submitting.current || isLoggingIn || !password || !activeUsers.some((user) => user.name === name)) return;
    submitting.current = true;
    try { await login({ name, password }); } catch { /* Login error is displayed below. */ }
    finally { submitting.current = false; }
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
                Select your username and enter your password to continue.
              </Text>

              <form onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }}>
                <Stack gap={4}>
                  <Select.Root collection={collection} value={name ? [name] : []} disabled={users.isLoading || !!users.error || isLoggingIn}
                    onValueChange={({ value }) => { setName(value[0] ?? ""); }}
                    onOpenChange={({ open }) => { if (!open && name) setTimeout(() => passwordRef.current?.focus(), 0); }}>
                    <Select.Label>Username</Select.Label>
                    <Select.HiddenSelect name="username" />
                    <Select.Control><Select.Trigger><Select.ValueText placeholder={users.isLoading ? "Loading users…" : "Select username"} /></Select.Trigger><Select.IndicatorGroup><Select.Indicator /></Select.IndicatorGroup></Select.Control>
                    <Portal><Select.Positioner><Select.Content maxH="260px" overflowY="auto" p={1}>
                      {collection.items.map((item) => <Select.Item key={item.value} item={item} py={1.5} px={2} fontSize="sm" borderRadius="sm" _highlighted={{ bg: "brand.subtle", color: "brand.fg" }}><Select.ItemText>{item.label}</Select.ItemText><Select.ItemIndicator /></Select.Item>)}
                    </Select.Content></Select.Positioner></Portal>
                  </Select.Root>
                  {users.error && <Text role="alert" color="fg.error" fontSize="sm">Could not load active users. <Button size="xs" variant="plain" onClick={() => void users.refetch()}>Retry</Button></Text>}
                  {!users.isLoading && !users.error && !activeUsers.length && <Text role="status" fontSize="sm">No active users available.</Text>}
                  <Field.Root required><Field.Label>Password<Field.RequiredIndicator /></Field.Label>
                    <Input ref={passwordRef} type="password" name="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={isLoggingIn} required />
                  </Field.Root>
                  {loginError && <Text role="alert" color="fg.error" fontSize="sm">{loginError}</Text>}
                  <Button type="submit" loading={isLoggingIn} disabled={!name || !password || users.isLoading || !!users.error || !activeUsers.some((user) => user.name === name)}>Sign in</Button>
                </Stack>
              </form>
            </Box>
          </Box>
        </Stack>
      </Center>
    </Flex>
  );
}
