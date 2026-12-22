"use client";

import { Badge, Box, Button, Grid, Heading, HStack, Stack, Table, Text, chakra } from "@chakra-ui/react";
import { LuCheck, LuMoon, LuRotateCcw, LuSun } from "react-icons/lu";
import { useAppTheme } from "@/theme/ThemeContext";
import { DEFAULT_THEME_ID, THEME_PRESETS, themeScale } from "@/theme/presets";
import { useColorMode } from "@/components/ui/color-mode";

export default function ThemeSetupPage() {
  const { themeId, theme, setTheme } = useAppTheme();
  const { colorMode, setColorMode } = useColorMode();
  return <Stack gap={5} maxW="1200px">
    <HStack justify="space-between" flexWrap="wrap" gap={3}>
      <Text color="fg.muted" fontSize="sm">Choose a theme to apply it throughout the project immediately.</Text>
      <Button size="sm" variant="outline" onClick={() => setTheme(DEFAULT_THEME_ID)}><LuRotateCcw />Reset to Navy</Button>
    </HStack>
    <Box borderWidth="1px" borderRadius="lg" bg="bg.panel" p={4}>
      <Heading size="md" mb={3}>Appearance</Heading>
      <HStack gap={3}>
        <Button variant={colorMode === "light" ? "solid" : "outline"} aria-pressed={colorMode === "light"} onClick={() => setColorMode("light")}><LuSun />Light</Button>
        <Button variant={colorMode === "dark" ? "solid" : "outline"} aria-pressed={colorMode === "dark"} onClick={() => setColorMode("dark")}><LuMoon />Dark</Button>
      </HStack>
    </Box>
    <Stack gap={3}>
      <Heading size="md">Colour theme</Heading>
      <Grid templateColumns={{ base: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }} gap={3}>
        {THEME_PRESETS.map((preset) => {
          const scale = themeScale(preset), selected = themeId === preset.id;
          return <chakra.button key={preset.id} type="button" aria-pressed={selected} aria-label={`Use ${preset.name} theme`} textAlign="left" bg="bg.panel"
            borderWidth="2px" borderColor={selected ? "brand.solid" : "border"} borderRadius="lg" p={4} cursor="pointer"
            _hover={{ borderColor: "brand.solid" }} _focusVisible={{ outline: "2px solid", outlineColor: "brand.focusRing", outlineOffset: "3px" }} onClick={() => setTheme(preset.id)}>
            <HStack gap={0} overflow="hidden" borderRadius="md" mb={3}>{[600, 500, 200, 100].map((step) => <Box key={step} flex={1} height="38px" bg={scale[step]} />)}</HStack>
            <HStack justify="space-between" mb={1}><Text fontWeight="semibold">{preset.name}</Text>{selected && <Box color="brand.fg"><LuCheck aria-label="Selected" /></Box>}</HStack>
            <Text fontSize="xs" color="fg.muted">{preset.description}</Text>
            <Text fontSize="xs" color="fg.muted" mt={1}>{preset.primary}</Text>
          </chakra.button>;
        })}
      </Grid>
    </Stack>
    <Box borderWidth="1px" borderRadius="lg" overflow="hidden" bg="bg.panel">
      <HStack p={4} bg="brand.subtle" justify="space-between" flexWrap="wrap"><Heading size="md">Preview</Heading><Badge bg="brand.solid" color="brand.contrast">{theme.name}</Badge></HStack>
      <Stack p={4} gap={4}>
        <HStack><Button>Primary action</Button><Button variant="outline">Secondary action</Button><Text color="brand.fg" fontSize="sm">Selected item</Text></HStack>
        <Box overflowX="auto"><Table.Root size="sm"><Table.Header><Table.Row bg="brand.solid">
          {["Date", "Payments", "Receipts", "Balance"].map((label) => <Table.ColumnHeader key={label} color="brand.contrast">{label}</Table.ColumnHeader>)}
        </Table.Row></Table.Header><Table.Body><Table.Row><Table.Cell>22-12-2026</Table.Cell><Table.Cell>1,000.00</Table.Cell><Table.Cell>250.00</Table.Cell><Table.Cell>750.00</Table.Cell></Table.Row>
          <Table.Row bg="brand.subtle" fontWeight="semibold"><Table.Cell>Total</Table.Cell><Table.Cell>1,000.00</Table.Cell><Table.Cell>250.00</Table.Cell><Table.Cell>750.00</Table.Cell></Table.Row>
        </Table.Body></Table.Root></Box>
      </Stack>
    </Box>
  </Stack>;
}
