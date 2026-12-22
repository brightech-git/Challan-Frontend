"use client";

import { ChakraProvider } from "@chakra-ui/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { system } from "@/theme/system";
import { ColorModeProvider } from "./color-mode";
import { Toaster } from "./toaster";
import { AppThemeProvider } from "@/theme/ThemeContext";

export function Provider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ChakraProvider value={system}>
        <AppThemeProvider><ColorModeProvider>
          {children}
          <Toaster />
        </ColorModeProvider></AppThemeProvider>
      </ChakraProvider>
    </QueryClientProvider>
  );
}
