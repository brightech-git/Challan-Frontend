import type { ReactNode } from "react";
import { Box } from "@chakra-ui/react";

/**
 * Makes a table cell as wide as its data. Very long text wraps instead of
 * being cut off. `width` (px) replaces the natural width, e.g. after a drag.
 */
export function FitContent({ children, width }: { children: ReactNode; width?: number }) {
  return (
    <Box
      display="inline-block"
      verticalAlign="middle"
      w="max-content"
      maxW={{ base: "220px", md: "260px" }}
      overflowWrap="anywhere"
      style={width ? { width, maxWidth: "none" } : undefined}
    >
      {children}
    </Box>
  );
}
